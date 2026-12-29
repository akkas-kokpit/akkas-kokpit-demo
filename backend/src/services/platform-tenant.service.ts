import { randomBytes } from "node:crypto";

import { prisma } from "../config/env.js";
import { ADMIN_PERMISSIONS } from "../constants/admin-permissions.js";
import {
    isSellableTenantModuleCode,
    SELLABLE_TENANT_MODULE_CODES,
    SELLABLE_TENANT_MODULES,
    TENANT_MODULES,
    type TenantModuleCode,
} from "../constants/tenant-modules.js";
import { DISCLOSURE } from "../content/disclosure.js";
import { AppError } from "../errors/app-error.js";
import { isUniqueConstraintError } from "../utils/prisma-errors.js";
import { decrypt, encrypt } from "../utils/crypto.js";
import { explainMailError } from "../utils/mail-error.js";
import { createMailTransport } from "../utils/mailer.js";
import { activeDisclosure } from "./disclosure.service.js";
import * as pdksLocations from "./pdks-locations.service.js";
import { assignDefaultRole } from "../utils/default-role.js";
import { HTTP_STATUS } from "../utils/http-status.js";
import { normalizeEmail } from "../utils/normalize-email.js";
import { hashPassword } from "../utils/password.js";
import { runWithTenant, runWithoutTenant } from "../utils/tenant-context.js";
import {
    createDefaultLists,
    type DefaultListCounts,
} from "../utils/tenant-defaults.js";
import {
    detectSignatureImageType,
    readSignatureImageSize,
} from "../utils/signature-storage.js";
import {
    deleteTenantLogo,
    saveTenantLogo,
    TENANT_LOGO_MAX_SIZE,
    tenantLogoUrl,
    TENANT_LOGO_SCALE,
} from "../utils/tenant-logo-storage.js";
import {
    createDefaultRoles,
    TEMPLATE_TENANT_ID,
} from "../utils/tenant-roles.js";

/**
 * Koqpit'in kendi firma yönetimi (Firmalar ekranı ve `npm run tenant` komutu).
 *
 * Bu işler başka firmalara kayıt açar ve bütün firmaları listeler; bu yüzden
 * firma filtresi olmadan (runWithoutTenant) çalışır. Ekrana yalnız platform
 * firmasındaki (Akkaş, id 1) "Firmaları yönet" yetkisi olanlar girebilir.
 */

/** Firmaları yöneten firma (Akkaş). Sunucu .env'deki ortak ayarları da o kullanır. */
export const PLATFORM_TENANT_ID = TEMPLATE_TENANT_ID;

/** Kısa ad kuralı: küçük harf, rakam ve tire (ör. loris, demo-a) */
export const TENANT_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function newQrCode(slug: string, kind: "giris" | "cikis"): string {
    return `koqpit-${slug}-${kind}-${randomBytes(12).toString("base64url")}`;
}

function conflict(message: string, field: string, code: string): AppError {
    return new AppError(message, {
        statusCode: HTTP_STATUS.CONFLICT,
        code,
        errors: [{ field, message }],
    });
}

export type TenantSummary = {
    id: number;
    slug: string;
    name: string;
    isActive: boolean;
    /** Firmaları yöneten firma (Akkaş) */
    isPlatform: boolean;
    userCount: number;
    /** Admin rolündeki kişi sayısı */
    adminCount: number;
    /**
     * Açık modüller. Diğer firmalarda yalnız satılanlar; Akkaş'ta (operasyon)
     * satılmayanlar da (Tahsilat, Akkaş İSG, Firma Yönetimi)
     */
    modules: TenantModuleCode[];
    logoUrl: string | null;
    /** Logonun menüdeki boyutu, yüzde (100: olağan) */
    logoScale: number;
    /** "own": firmanın kendi SMTP'si, "server": sunucu .env (Akkaş), null: girilmedi (e-posta gitmez) */
    mail: "own" | "server" | null;
    /** KVKK veri sorumlusu bilgileri (unvan, adres, e-posta) tam mı */
    hasKvkkInfo: boolean;
    /** Firmanın kendi aydınlatma metni yüklü mü */
    hasOwnDisclosure: boolean;
    /** ÇSYS QR kodları hazır mı (Akkaş sunucudaki kodları kullanır) */
    hasQrCodes: boolean;
    /** Aktif QR lokasyonu sayısı; 0 ise QR ile giriş çalışmaz */
    qrLocationCount: number;
    createdAt: string;
};

/** Firma formundaki modül seçenekleri */
export function sellableModules() {
    return SELLABLE_TENANT_MODULES.map((module) => ({
        code: module.code,
        name: module.name,
        /** Modülün yetkileri: ekrandaki menü önizlemesi için */
        permissions: [...module.permissions] as string[],
        locked: false,
    }));
}

/** Koqpit'in kendi modülü: Akkaş'ta kapatılırsa Firmalar ekranına kimse giremez */
const PLATFORM_MODULE_CODE: TenantModuleCode = "platform";

/**
 * Firma sayfasındaki modül seçenekleri. Akkaş (operasyon) bütün modülleri görür
 * ve açıp kapatır; satılmayanlar (Tahsilat, Akkaş İSG) diğer firmalarda hiç çıkmaz.
 */
export function moduleOptions(id: number) {
    if (id !== PLATFORM_TENANT_ID) return sellableModules();
    return TENANT_MODULES.map((module) => ({
        code: module.code,
        name: module.name,
        permissions: [...module.permissions] as string[],
        locked: module.code === PLATFORM_MODULE_CODE,
    }));
}

/** Firmada ekrandan açılıp kapatılabilen modüller */
function editableModuleCodes(id: number): readonly TenantModuleCode[] {
    return id === PLATFORM_TENANT_ID
        ? TENANT_MODULES.map((module) => module.code).filter(
            (code) => code !== PLATFORM_MODULE_CODE,
        )
        : SELLABLE_TENANT_MODULE_CODES;
}

const summaryInclude = {
    modules: { select: { moduleCode: true } },
    mailSettings: { select: { tenantId: true } },
    _count: {
        select: {
            users: true,
            disclosures: true,
            pdksLocations: { where: { isActive: true } },
        },
    },
} as const;

type TenantWithSummary = Awaited<
    ReturnType<typeof findTenantsWithSummary>
>[number];

function findTenantsWithSummary(where?: { id: number }) {
    return prisma.tenant.findMany({
        where,
        orderBy: { id: "asc" },
        include: summaryInclude,
    });
}

async function adminCounts(tenantIds: number[]): Promise<Map<number, number>> {
    const rows = await prisma.user.groupBy({
        by: ["tenantId"],
        where: { tenantId: { in: tenantIds }, role: "ADMIN" },
        _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.tenantId, row._count._all]));
}

function toSummary(
    tenant: TenantWithSummary,
    admins: Map<number, number>,
): TenantSummary {
    const isPlatform = tenant.id === PLATFORM_TENANT_ID;
    return {
        id: tenant.id,
        slug: tenant.slug,
        name: tenant.name,
        isActive: tenant.isActive,
        isPlatform,
        userCount: tenant._count.users,
        adminCount: admins.get(tenant.id) ?? 0,
        modules: (isPlatform
            ? TENANT_MODULES.map((module) => module.code)
            : SELLABLE_TENANT_MODULE_CODES
        ).filter((code) =>
            tenant.modules.some((item) => item.moduleCode === code),
        ),
        logoUrl: tenantLogoUrl(tenant.logoFile),
        logoScale: tenant.logoScale,
        mail: tenant.mailSettings ? "own" : isPlatform ? "server" : null,
        hasKvkkInfo: Boolean(
            tenant.legalName && tenant.legalAddress && tenant.kvkkEmail,
        ),
        hasOwnDisclosure: tenant._count.disclosures > 0,
        hasQrCodes:
            isPlatform || Boolean(tenant.pdksQrInCode && tenant.pdksQrOutCode),
        // Akkaş'ta hiç lokasyon yoksa sunucudaki (.env) ofis konumları geçerli
        qrLocationCount:
            tenant._count.pdksLocations ||
            (isPlatform ? pdksLocations.envOfficeAreas().length : 0),
        createdAt: tenant.createdAt.toISOString(),
    };
}

/** Bütün firmalar (Firmalar sayfası) */
export async function listTenants(): Promise<TenantSummary[]> {
    return runWithoutTenant(async () => {
        const tenants = await findTenantsWithSummary();
        const admins = await adminCounts(tenants.map((tenant) => tenant.id));
        return tenants.map((tenant) => toSummary(tenant, admins));
    });
}

/** Tek firma (firma sayfası) */
export async function getTenant(id: number): Promise<TenantSummary> {
    return runWithoutTenant(async () => {
        const [tenant] = await findTenantsWithSummary({ id });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }
        return toSummary(tenant, await adminCounts([tenant.id]));
    });
}

export type CreateTenantInput = {
    slug: string;
    name: string;
    modules: TenantModuleCode[];
    /** Firmanın ilk yöneticisi (Admin). Komut satırında sonradan create:user ile de eklenebilir. */
    admin?: { firstName: string; lastName: string; email: string };
};

export type CreateTenantResult = {
    tenant: { id: number; slug: string; name: string };
    roleCount: number;
    lists: DefaultListCounts;
    admin: { id: number; email: string } | null;
};

/**
 * Yeni firma açar: firma + modüller + ÇSYS QR kodları, Admin ve Çalışan rolleri,
 * başlangıç listeleri ve (verildiyse) ilk yönetici. Yönetici sunucudaki
 * başlangıç şifresiyle açılır ve ilk girişte şifresini değiştirir.
 */
export async function createTenant(
    input: CreateTenantInput,
): Promise<CreateTenantResult> {
    return runWithoutTenant(async () => {
        const slug = input.slug.trim().toLowerCase();
        const name = input.name.trim();
        const modules = [...new Set(input.modules)];
        const adminEmail = input.admin ? normalizeEmail(input.admin.email) : null;

        // Önce bütün kontroller: yarım kalmış firma açılmasın
        if (
            await prisma.tenant.findUnique({ where: { slug }, select: { id: true } })
        ) {
            throw conflict(
                `"${slug}" kısa adlı bir firma zaten var.`,
                "slug",
                "TENANT_SLUG_TAKEN",
            );
        }
        if (adminEmail) await assertEmailFree(adminEmail, "admin.email");
        if (input.admin) initialPassword();

        const tenant = await prisma.tenant
            .create({
                data: {
                    slug,
                    name,
                    modules: { create: modules.map((moduleCode) => ({ moduleCode })) },
                    pdksQrInCode: newQrCode(slug, "giris"),
                    pdksQrOutCode: newQrCode(slug, "cikis"),
                },
                select: { id: true, slug: true, name: true },
            })
            .catch((error: unknown) => {
                // Aynı anda aynı kısa adla iki firma açılırsa
                if (isUniqueConstraintError(error)) {
                    throw conflict(
                        `"${slug}" kısa adlı bir firma zaten var.`,
                        "slug",
                        "TENANT_SLUG_TAKEN",
                    );
                }
                throw error;
            });

        // Admin (bütün yetkiler) ve Çalışan (yetkilerini firmanın Admin'i seçer)
        const roleCount = await createDefaultRoles(tenant.id);
        // Ziyaret amaçları, kargo firmaları, paket türleri, demirbaş kategorileri
        const lists = await createDefaultLists(tenant.id);

        const admin = input.admin
            ? await createAdminUser(tenant.id, input.admin)
            : null;

        return { tenant, roleCount, lists, admin };
    });
}

/**
 * Firmanın modüllerini değiştirir (yalnız satılan modüller; Koqpit'in kendi
 * modülüne dokunulmaz). Yeni açılan modüllerin sayfaları firmanın Admin
 * rolüne eklenir; kapatılan modülün verisi silinmez, yalnız gizlenir.
 */
export async function updateTenantModules(
    id: number,
    modules: TenantModuleCode[],
): Promise<TenantSummary> {
    await runWithoutTenant(async () => {
        const tenant = await prisma.tenant.findUnique({
            where: { id },
            select: { id: true, modules: { select: { moduleCode: true } } },
        });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }

        // Satılmayan modüller yalnız Akkaş'ta açılıp kapanır; Firma Yönetimi hiç kapanmaz
        const editable = editableModuleCodes(id);
        const notAllowed = modules.filter(
            (code) =>
                !editable.includes(code) && code !== PLATFORM_MODULE_CODE,
        );
        if (notAllowed.length > 0) {
            throw new AppError("Bu modül bu firmaya açılamaz.", {
                statusCode: HTTP_STATUS.BAD_REQUEST,
                code: "TENANT_MODULE_NOT_ALLOWED",
            });
        }
        const wanted = new Set<string>(modules);
        const before = tenant.modules.map((item) => item.moduleCode);
        const added = editable.filter(
            (code) => wanted.has(code) && !before.includes(code),
        );
        const removed = before.filter(
            (code) =>
                (editable as readonly string[]).includes(code) &&
                !wanted.has(code),
        );

        // Yeni açılan modüllerin sayfaları Admin'e (çalışan sayfaları hariç)
        const admin = await prisma.role.findFirst({
            where: { tenantId: id, isSystem: true },
            select: { id: true },
        });
        const adminPermissions = TENANT_MODULES.filter((module) =>
            (added as string[]).includes(module.code),
        )
            .flatMap((module) => [...module.permissions])
            .filter((permission) => ADMIN_PERMISSIONS.includes(permission));

        await prisma.$transaction([
            prisma.tenantModule.deleteMany({
                where: { tenantId: id, moduleCode: { in: removed } },
            }),
            prisma.tenantModule.createMany({
                data: added.map((moduleCode) => ({ tenantId: id, moduleCode })),
                skipDuplicates: true,
            }),
            ...(admin && adminPermissions.length > 0
                ? [
                    prisma.rolePermission.createMany({
                        data: adminPermissions.map((permission) => ({
                            roleId: admin.id,
                            permission,
                        })),
                        skipDuplicates: true,
                    }),
                ]
                : []),
        ]);
    });
    return getTenant(id);
}

export type UpdateTenantInput = { name?: string; isActive?: boolean };

/**
 * Firmanın adını değiştirir ya da firmayı pasife alır / aktif eder. Pasif
 * firmada kimse giriş yapamaz (veri silinmez). Firmaları yöneten firma
 * (Akkaş) pasife alınamaz: Firmalar ekranına giren kalmazdı.
 */
export async function updateTenant(
    id: number,
    input: UpdateTenantInput,
): Promise<TenantSummary> {
    await runWithoutTenant(async () => {
        const tenant = await prisma.tenant.findUnique({
            where: { id },
            select: { id: true },
        });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }
        if (input.isActive === false && id === PLATFORM_TENANT_ID) {
            throw new AppError("Firmaları yöneten firma pasife alınamaz.", {
                statusCode: HTTP_STATUS.BAD_REQUEST,
                code: "PLATFORM_TENANT_LOCKED",
            });
        }
        await prisma.tenant.update({
            where: { id },
            data: {
                ...(input.name !== undefined ? { name: input.name.trim() } : {}),
                ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
            },
        });
    });
    return getTenant(id);
}

/* ---------- Yöneticiler ---------- */

export type TenantAdmin = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    isActive: boolean;
    /** Başlangıç şifresiyle duruyor: ilk girişini (şifre değiştirmeyi) henüz yapmadı */
    mustChangePassword: boolean;
};

export type AdminInput = { firstName: string; lastName: string; email: string };

/** Sunucudaki başlangıç şifresi; yoksa hata */
function initialPassword(): string {
    const value = process.env.INITIAL_PASSWORD;
    if (!value || value.length < 8) {
        throw new AppError(
            "Sunucuda başlangıç şifresi (INITIAL_PASSWORD) tanımlı değil.",
            {
                statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
                code: "INITIAL_PASSWORD_MISSING",
            },
        );
    }
    return value;
}

/** Her kişinin e-postası bütün firmalarda tek olmalı */
async function assertEmailFree(email: string, field = "email"): Promise<void> {
    if (
        await prisma.user.findUnique({ where: { email }, select: { id: true } })
    ) {
        throw conflict(
            "Bu e-posta adresi başka bir kişide kayıtlı. Her kişinin e-postası tek olmalı.",
            field,
            "EMAIL_TAKEN",
        );
    }
}

/** Firmaya yönetici (Admin) açar: başlangıç şifresiyle, ilk girişte şifresini değiştirir */
async function createAdminUser(
    tenantId: number,
    input: AdminInput,
): Promise<{ id: number; email: string }> {
    const email = normalizeEmail(input.email);
    await assertEmailFree(email);
    const user = await prisma.user
        .create({
            data: {
                tenant: { connect: { id: tenantId } },
                firstName: input.firstName.trim(),
                lastName: input.lastName.trim(),
                email,
                passwordHash: await hashPassword(initialPassword()),
                role: "ADMIN",
                mustChangePassword: true,
            },
            select: { id: true, email: true, role: true },
        })
        .catch((error: unknown) => {
            // Aynı anda aynı e-postayla iki kişi açılırsa
            if (isUniqueConstraintError(error)) {
                throw conflict(
                    "Bu e-posta adresi başka bir kişide kayıtlı. Her kişinin e-postası tek olmalı.",
                    "email",
                    "EMAIL_TAKEN",
                );
            }
            throw error;
        });
    await assignDefaultRole(user.id, user.role);
    return { id: user.id, email: user.email };
}

async function assertTenantExists(id: number): Promise<void> {
    if (
        !(await prisma.tenant.findUnique({ where: { id }, select: { id: true } }))
    ) {
        throw new AppError("Firma bulunamadı.", {
            statusCode: HTTP_STATUS.NOT_FOUND,
            code: "TENANT_NOT_FOUND",
        });
    }
}

/** Firmanın yöneticileri (Admin) */
export async function listTenantAdmins(id: number): Promise<TenantAdmin[]> {
    return runWithoutTenant(async () => {
        await assertTenantExists(id);
        return prisma.user.findMany({
            where: { tenantId: id, role: "ADMIN" },
            orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                isActive: true,
                mustChangePassword: true,
            },
        });
    });
}

/** Firmaya yeni yönetici ekler */
export async function addTenantAdmin(
    id: number,
    input: AdminInput,
): Promise<TenantAdmin[]> {
    await runWithoutTenant(async () => {
        await assertTenantExists(id);
        await createAdminUser(id, input);
    });
    return listTenantAdmins(id);
}

/**
 * Yöneticinin şifresini başlangıç şifresine döndürür; açık oturumları kapanır,
 * ilk girişte yeni şifre belirler. Kendi şifresi buradan sıfırlanamaz.
 */
export async function resetTenantAdminPassword(
    tenantId: number,
    userId: number,
    actorId: number,
): Promise<TenantAdmin[]> {
    if (userId === actorId) {
        throw new AppError(
            "Kendi şifrenizi buradan sıfırlayamazsınız, şifre değiştirme ekranını kullanın.",
            {
                statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
                code: "CANNOT_RESET_OWN_PASSWORD",
            },
        );
    }
    await runWithoutTenant(async () => {
        const user = await prisma.user.findFirst({
            where: { id: userId, tenantId, role: "ADMIN" },
            select: { id: true },
        });
        if (!user) {
            throw new AppError("Yönetici bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "USER_NOT_FOUND",
            });
        }
        const passwordHash = await hashPassword(initialPassword());
        await prisma.$transaction([
            prisma.user.update({
                where: { id: userId },
                data: {
                    passwordHash,
                    mustChangePassword: true,
                    passwordChangedAt: null,
                },
            }),
            prisma.authSession.updateMany({
                where: { userId, revokedAt: null },
                data: { revokedAt: new Date() },
            }),
        ]);
    });
    return listTenantAdmins(tenantId);
}

/* ---------- Logo ---------- */

function invalidLogo(message: string, code: string): AppError {
    return new AppError(message, {
        statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        code,
    });
}

/**
 * Firma logosunu yükler (eskisinin yerine geçer). PNG ya da JPG, en fazla 1 MB,
 * en az 40×16 piksel. Menüde ve ziyaretçi çıktılarında koyu zeminde durur:
 * beyaz yazılı, saydam zeminli PNG en iyi görünür.
 */
export async function setTenantLogo(
    id: number,
    buffer: Buffer,
    scale?: number,
): Promise<{
    tenant: TenantSummary;
    width: number | null;
    height: number | null;
    type: "png" | "jpg";
}> {
    if (
        scale !== undefined &&
        (!Number.isInteger(scale) ||
            scale < TENANT_LOGO_SCALE.min ||
            scale > TENANT_LOGO_SCALE.max)
    ) {
        throw invalidLogo(
            `Logo boyutu %${TENANT_LOGO_SCALE.min} ile %${TENANT_LOGO_SCALE.max} arasında olmalı.`,
            "INVALID_LOGO_SCALE",
        );
    }
    if (buffer.length > TENANT_LOGO_MAX_SIZE) {
        throw invalidLogo(
            "Logo en fazla 1 MB olabilir. Daha küçük bir dosya isteyin ya da küçültün.",
            "FILE_TOO_LARGE",
        );
    }
    const type = detectSignatureImageType(buffer);
    if (!type)
        throw invalidLogo(
            "Logo PNG ya da JPG olmalı (SVG, PDF kabul edilmez).",
            "INVALID_FILE_TYPE",
        );
    const size = readSignatureImageSize(buffer, type);
    // Menüde en fazla 36 piksel yüksek durur; bundan çok küçüğü bulanık görünür
    if (size && (size.width < 40 || size.height < 16)) {
        throw invalidLogo(
            `Logo çok küçük (${size.width}×${size.height}). En az 40×16 piksel olmalı.`,
            "IMAGE_TOO_SMALL",
        );
    }

    await runWithoutTenant(async () => {
        const tenant = await prisma.tenant.findUnique({
            where: { id },
            select: { logoFile: true },
        });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }
        const storedName = await saveTenantLogo(buffer, type);
        await prisma.tenant.update({
            where: { id },
            data: { logoFile: storedName, logoScale: scale },
        });
        await deleteTenantLogo(tenant.logoFile);
    });
    return {
        tenant: await getTenant(id),
        width: size?.width ?? null,
        height: size?.height ?? null,
        type,
    };
}

/** Firma logosunu kaldırır; menüde yine firma adı yazar */
export async function removeTenantLogo(id: number): Promise<TenantSummary> {
    await runWithoutTenant(async () => {
        const tenant = await prisma.tenant.findUnique({
            where: { id },
            select: { logoFile: true },
        });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }
        if (!tenant.logoFile) return;
        await prisma.tenant.update({
            where: { id },
            data: { logoFile: null, logoScale: TENANT_LOGO_SCALE.default },
        });
        await deleteTenantLogo(tenant.logoFile);
    });
    return getTenant(id);
}

/* ---------- KVKK ---------- */

export type TenantKvkk = {
    legalName: string | null;
    legalAddress: string | null;
    kvkkEmail: string | null;
    /**
     * Çalışanlara gösterilen metin. "own": firmanın kendi metni, "platform":
     * Akkaş'ın metni (kodda), "template": Koqpit şablonu (bilgilerle doldurulmuş),
     * null: bilgiler eksik, aydınlatma penceresi açılmaz.
     */
    source: "own" | "platform" | "template" | null;
    shown: { version: string; title: string; body: string } | null;
    /** Firmanın yüklediği metinler, yeniden eskiye (kanıt: silinmez) */
    ownVersions: { version: string; title: string; createdAt: string }[];
};

export async function getTenantKvkk(id: number): Promise<TenantKvkk> {
    return runWithoutTenant(async () => {
        const tenant = await prisma.tenant.findUnique({
            where: { id },
            select: { legalName: true, legalAddress: true, kvkkEmail: true },
        });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }
        const own = await prisma.tenantDisclosure.findMany({
            where: { tenantId: id },
            orderBy: { createdAt: "desc" },
            select: { version: true, title: true, createdAt: true },
        });
        const shown = await activeDisclosure(id);
        const source: TenantKvkk["source"] = !shown
            ? null
            : own.length > 0
                ? "own"
                : id === PLATFORM_TENANT_ID && shown.version === DISCLOSURE.version
                    ? "platform"
                    : "template";
        return {
            ...tenant,
            source,
            shown: shown
                ? { version: shown.version, title: shown.title, body: shown.body }
                : null,
            ownVersions: own.map((item) => ({
                ...item,
                createdAt: item.createdAt.toISOString(),
            })),
        };
    });
}

/** Veri sorumlusu bilgileri (şablon metinde kullanılır) */
export async function updateTenantKvkkInfo(
    id: number,
    input: { legalName: string; legalAddress: string; kvkkEmail: string },
): Promise<TenantKvkk> {
    await runWithoutTenant(async () => {
        await assertTenantExists(id);
        await prisma.tenant.update({
            where: { id },
            data: {
                legalName: input.legalName.trim(),
                legalAddress: input.legalAddress.trim(),
                kvkkEmail: input.kvkkEmail.trim().toLowerCase(),
            },
        });
    });
    return getTenantKvkk(id);
}

/**
 * Firmanın kendi aydınlatma metnini yayınlar: yeni sürüm olur, çalışanlar bir
 * sonraki girişte yeniden okur. Eski sürümler ve okuma kayıtları silinmez.
 */
export async function publishTenantDisclosure(
    id: number,
    input: { title: string; body: string },
): Promise<TenantKvkk> {
    const body = input.body
        .replace(/^\uFEFF/, "")
        .replace(/\r\n/g, "\n")
        .trim();
    if (body.length < 200) {
        throw new AppError(
            "Metin çok kısa görünüyor; metnin tamamını yapıştırdığınızdan emin olun.",
            {
                statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
                code: "DISCLOSURE_TOO_SHORT",
                errors: [
                    { field: "body", message: "Metin en az 200 karakter olmalı." },
                ],
            },
        );
    }
    await runWithoutTenant(async () => {
        await assertTenantExists(id);
        // Sürüm: bugünün tarihi + o gün kaçıncı yükleme olduğu (ör. 2026-12-17.1)
        const today = new Date().toLocaleDateString("sv-SE", {
            timeZone: "Europe/Istanbul",
        });
        const sameDay = await prisma.tenantDisclosure.count({
            where: { tenantId: id, version: { startsWith: `${today}.` } },
        });
        await prisma.tenantDisclosure.create({
            data: {
                tenantId: id,
                version: `${today}.${sameDay + 1}`,
                title: input.title.trim(),
                body,
            },
        });
    });
    return getTenantKvkk(id);
}

/* ---------- E-posta (SMTP) ---------- */

export type TenantMail = {
    /** Firmanın kendi mail ayarı kayıtlı mı */
    configured: boolean;
    /** Ayar yoksa: Akkaş sunucudaki ortak ayarı kullanır, diğer firmalardan e-posta gitmez */
    usesServer: boolean;
    host: string | null;
    port: number | null;
    /** "ssl": baştan şifreli (465), "starttls": 587 / 25 / 2525 */
    security: "ssl" | "starttls" | null;
    username: string | null;
    /** Şifre kayıtlı mı (şifrenin kendisi hiçbir zaman gönderilmez) */
    hasPassword: boolean;
    fromName: string | null;
    fromAddress: string | null;
    updatedAt: string | null;
};

export type TenantMailInput = {
    host: string;
    port: number;
    security: "ssl" | "starttls";
    /** false: kimlik doğrulamasız sunucu (kullanıcı adı / şifre gönderilmez) */
    auth: boolean;
    username?: string | null;
    /** Boşsa ve kullanıcı adı aynıysa kayıtlı şifre kalır */
    password?: string | null;
    fromName: string;
    fromAddress: string;
};

export async function getTenantMail(id: number): Promise<TenantMail> {
    return runWithoutTenant(async () => {
        await assertTenantExists(id);
        const settings = await prisma.tenantMailSettings.findUnique({
            where: { tenantId: id },
        });
        return {
            configured: Boolean(settings),
            usesServer: !settings && id === PLATFORM_TENANT_ID,
            host: settings?.host ?? null,
            port: settings?.port ?? null,
            security: settings ? (settings.secure ? "ssl" : "starttls") : null,
            username: settings?.username ?? null,
            hasPassword: Boolean(settings?.passwordEnc),
            fromName: settings?.fromName ?? null,
            fromAddress: settings?.fromAddress ?? null,
            updatedAt: settings?.updatedAt.toISOString() ?? null,
        };
    });
}

/** Mail ayarını kaydeder. Şifre şifrelenerek saklanır (PERSONNEL_ENCRYPTION_KEY). */
export async function saveTenantMail(
    id: number,
    input: TenantMailInput,
): Promise<TenantMail> {
    await runWithoutTenant(async () => {
        await assertTenantExists(id);
        const existing = await prisma.tenantMailSettings.findUnique({
            where: { tenantId: id },
        });
        const fromAddress = input.fromAddress.trim().toLowerCase();
        const username = input.auth ? input.username?.trim() || fromAddress : null;

        let passwordEnc: string | null = null;
        if (username) {
            const password = input.password ?? "";
            if (password) {
                passwordEnc = encrypt(password);
            } else if (existing?.passwordEnc && existing.username === username) {
                passwordEnc = existing.passwordEnc;
            } else {
                throw new AppError("Şifre girilmedi.", {
                    statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
                    code: "VALIDATION_ERROR",
                    errors: [{ field: "password", message: "Şifre zorunlu." }],
                });
            }
        }

        const data = {
            host: input.host.trim().toLowerCase(),
            port: input.port,
            secure: input.security === "ssl",
            username,
            passwordEnc,
            fromName: input.fromName.trim(),
            fromAddress,
        };
        await prisma.tenantMailSettings.upsert({
            where: { tenantId: id },
            create: { tenantId: id, ...data },
            update: data,
        });
    });
    return getTenantMail(id);
}

/** Mail ayarını siler: firmadan e-posta gitmez (Akkaş sunucu ayarına döner) */
export async function removeTenantMail(id: number): Promise<TenantMail> {
    await runWithoutTenant(async () => {
        await assertTenantExists(id);
        await prisma.tenantMailSettings.deleteMany({ where: { tenantId: id } });
    });
    return getTenantMail(id);
}

/** Kayıtlı ayarla deneme e-postası gönderir; olmazsa anlaşılır bir hata döner */
export async function sendTenantTestMail(
    id: number,
    to: string,
): Promise<void> {
    const { settings, tenantName } = await runWithoutTenant(async () => {
        const tenant = await prisma.tenant.findUnique({
            where: { id },
            select: { name: true },
        });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }
        return {
            tenantName: tenant.name,
            settings: await prisma.tenantMailSettings.findUnique({
                where: { tenantId: id },
            }),
        };
    });
    if (!settings) {
        throw new AppError("Önce mail ayarını kaydedin.", {
            statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
            code: "MAIL_NOT_CONFIGURED",
        });
    }

    const transporter = createMailTransport({
        host: settings.host,
        port: settings.port,
        secure: settings.secure,
        username: settings.username,
        password: settings.passwordEnc ? decrypt(settings.passwordEnc) : null,
    });
    try {
        await transporter.verify();
        await transporter.sendMail({
            from: { name: settings.fromName, address: settings.fromAddress },
            to,
            subject: `Koqpit · ${tenantName} test e-postası`,
            text: `Bu bir deneme e-postasıdır. ${tenantName} firmasının Koqpit e-posta ayarı çalışıyor.`,
        });
    } catch (error) {
        throw new AppError(
            `Test e-postası gönderilemedi: ${explainMailError(error)}`,
            {
                statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
                code: "MAIL_TEST_FAILED",
            },
        );
    } finally {
        transporter.close();
    }
}

/* ---------- ÇSYS QR kodları ---------- */

export type TenantQr = {
    /** QR'ların içindeki yazı; okutulunca giriş / çıkış sayılır */
    inCode: string | null;
    outCode: string | null;
    /** Akkaş: firmaya özel kod üretilmemiş, sunucudaki (.env) kodlar geçerli */
    usesServerCodes: boolean;
};

export async function getTenantQr(id: number): Promise<TenantQr> {
    return runWithoutTenant(async () => {
        const tenant = await prisma.tenant.findUnique({
            where: { id },
            select: {
                pdksQrInCode: true,
                pdksQrOutCode: true,
            },
        });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }
        // pdks.service.ts ile aynı kural: Akkaş'ta kod yoksa sunucu kodları geçerli
        const usesServerCodes = id === PLATFORM_TENANT_ID && !tenant.pdksQrInCode;
        return {
            inCode:
                (usesServerCodes
                    ? process.env.PDKS_QR_CODE
                    : tenant.pdksQrInCode
                )?.trim() || null,
            outCode:
                (usesServerCodes
                    ? process.env.PDKS_QR_OUT_CODE
                    : tenant.pdksQrOutCode
                )?.trim() || null,
            usesServerCodes,
        };
    });
}

/**
 * Yeni giriş / çıkış kodları üretir. Eski basılı QR'lar artık çalışmaz:
 * yalnız QR'lar kaybolunca ya da başkasının eline geçince kullanılır.
 */
export async function renewTenantQr(id: number): Promise<TenantQr> {
    await runWithoutTenant(async () => {
        const tenant = await prisma.tenant.findUnique({
            where: { id },
            select: { slug: true },
        });
        if (!tenant) {
            throw new AppError("Firma bulunamadı.", {
                statusCode: HTTP_STATUS.NOT_FOUND,
                code: "TENANT_NOT_FOUND",
            });
        }
        await prisma.tenant.update({
            where: { id },
            data: {
                pdksQrInCode: newQrCode(tenant.slug, "giris"),
                pdksQrOutCode: newQrCode(tenant.slug, "cikis"),
            },
        });
    });
    return getTenantQr(id);
}

/* ---------- ÇSYS QR lokasyonları (firmanın yerine) ---------- */

/**
 * Firma QR lokasyonlarını beceremezse biz onun yerine gireriz. Firmanın kendi
 * Hesap Yönetimi › QR Lokasyonları sayfasıyla aynı kayıtlar ve aynı kurallar:
 * işlem o firmanın bağlamında çalışır, başka firmanın kaydına dokunulamaz.
 */
async function inTenant<T>(id: number, action: () => Promise<T>): Promise<T> {
    await runWithoutTenant(() => assertTenantExists(id));
    // Prisma sorgusu await edilince çalışır; await bu bağlamın içinde olmalı,
    // yoksa sorgu isteğin kendi firmasında (Akkaş) çalışır
    return runWithTenant(id, async () => await action());
}

export function listTenantLocations(id: number) {
    return inTenant(id, () => pdksLocations.listLocations());
}

export function createTenantLocation(id: number, body: unknown) {
    return inTenant(id, () => pdksLocations.createLocation(body));
}

export function updateTenantLocation(
    id: number,
    locationId: unknown,
    body: unknown,
) {
    return inTenant(id, () => pdksLocations.updateLocation(locationId, body));
}

export function deleteTenantLocation(id: number, locationId: unknown) {
    return inTenant(id, () => pdksLocations.deleteLocation(locationId));
}

/** Akkaş: sunucudaki (.env) ofis konumlarını listeye aktarır */
export function importTenantEnvOffices(id: number) {
    return inTenant(id, () => pdksLocations.importEnvOffices());
}
