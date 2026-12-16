/**
 * Firma (Tenant) yönetimi. Yönetim paneli yapılana kadar firmalar bu komutla yönetilir.
 *
 *   npm run tenant -- list
 *   npm run tenant -- moduller
 *   npm run tenant -- create <kısa-ad> "<Firma adı>" <modül,modül,...|hepsi>
 *   npm run tenant -- set-modules <kısa-ad> <modül,modül,...|hepsi|hicbiri>
 *   npm run tenant -- deactivate <kısa-ad>
 *   npm run tenant -- activate <kısa-ad>
 *   npm run tenant -- qr <kısa-ad> [--yenile]
 *
 * Firmanın ilk yöneticisi: npm run create:user -- <Ad> <Soyad> <e-posta> ADMIN <kısa-ad>
 */
import { randomBytes } from "node:crypto";

import { prisma } from "../config/env.js";
import {
    isTenantModuleCode,
    TENANT_MODULE_CODES,
    TENANT_MODULES,
    type TenantModuleCode,
} from "../constants/tenant-modules.js";
import { copyTemplateRoles, TEMPLATE_TENANT_ID } from "../utils/tenant-roles.js";

const USAGE = `Kullanım:
  npm run tenant -- list
  npm run tenant -- moduller
  npm run tenant -- create <kısa-ad> "<Firma adı>" <modül,modül,...|hepsi>
  npm run tenant -- set-modules <kısa-ad> <modül,modül,...|hepsi|hicbiri>
  npm run tenant -- deactivate <kısa-ad>
  npm run tenant -- activate <kısa-ad>
  npm run tenant -- qr <kısa-ad> [--yenile]`;

/** ÇSYS QR kodunun içindeki yazı: tahmin edilemez, firmaya özel */
function newQrCode(slug: string, kind: "giris" | "cikis"): string {
    return `koqpit-${slug}-${kind}-${randomBytes(12).toString("base64url")}`;
}

/** Kısa ad: küçük harf, rakam ve tire (ör. loris, demo-a) */
function parseSlug(raw: string | undefined): string {
    const slug = raw?.trim().toLowerCase();
    if (!slug) throw new Error(USAGE);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 40) {
        throw new Error(
            `Geçersiz kısa ad: "${raw}". Küçük harf, rakam ve tire kullanın (ör. loris, demo-a).`,
        );
    }
    return slug;
}

function parseModules(raw: string | undefined): TenantModuleCode[] {
    const value = raw?.trim().toLowerCase();
    if (!value) throw new Error(USAGE);
    if (value === "hepsi") return [...TENANT_MODULE_CODES];
    if (value === "hicbiri") return [];

    const codes = [...new Set(value.split(",").map((code) => code.trim()).filter(Boolean))];
    const unknown = codes.filter((code) => !isTenantModuleCode(code));
    if (unknown.length > 0) {
        throw new Error(
            `Bilinmeyen modül: ${unknown.join(", ")}\nGeçerli modüller: ${TENANT_MODULE_CODES.join(", ")}`,
        );
    }
    return codes.filter(isTenantModuleCode);
}

async function findTenant(slug: string) {
    const tenant = await prisma.tenant.findUnique({
        where: { slug },
        include: {
            modules: { select: { moduleCode: true } },
            _count: { select: { users: true } },
        },
    });
    if (!tenant) throw new Error(`"${slug}" kısa adlı firma bulunamadı.`);
    return tenant;
}

async function list() {
    const tenants = await prisma.tenant.findMany({
        orderBy: { id: "asc" },
        include: {
            modules: { select: { moduleCode: true } },
            _count: { select: { users: true } },
        },
    });
    for (const tenant of tenants) {
        const modules = tenant.modules.map((m) => m.moduleCode).join(", ") || "(modül yok)";
        console.log(
            `#${tenant.id} ${tenant.slug} · ${tenant.name} · ${tenant.isActive ? "aktif" : "PASİF"} · ${tenant._count.users} kişi`,
        );
        console.log(`    Modüller: ${modules}`);
    }
}

function listModules() {
    for (const module of TENANT_MODULES) {
        console.log(`${module.code.padEnd(18)} ${module.name}`);
    }
}

async function create(args: string[]) {
    const slug = parseSlug(args[0]);
    const name = args[1]?.trim();
    if (!name) throw new Error(USAGE);
    const modules = parseModules(args[2]);

    if (await prisma.tenant.findUnique({ where: { slug } })) {
        throw new Error(`"${slug}" kısa adlı bir firma zaten var.`);
    }

    const tenant = await prisma.tenant.create({
        data: {
            slug,
            name,
            modules: { create: modules.map((moduleCode) => ({ moduleCode })) },
            pdksQrInCode: newQrCode(slug, "giris"),
            pdksQrOutCode: newQrCode(slug, "cikis"),
        },
    });

    // Varsayılan roller (Admin, Çalışan...) Demo firmasından kopyalanır
    const roleCount = await copyTemplateRoles(tenant.id);

    console.log(`Firma oluşturuldu: #${tenant.id} ${tenant.slug} · ${tenant.name}`);
    console.log(`Roller: ${roleCount} rol Demo firmasından kopyalandı`);
    console.log(`Modüller: ${modules.join(", ") || "(modül yok)"}`);
    console.log(`İlk yönetici: npm run create:user -- <Ad> <Soyad> <e-posta> ADMIN ${tenant.slug}`);
    console.log(`ÇSYS QR kodları: npm run tenant -- qr ${tenant.slug}`);
}

/** Firmanın ÇSYS QR kodlarını gösterir; --yenile ile yenilerini üretir (eski basılı QR'lar geçersiz olur) */
async function qr(args: string[]) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    let codes = await prisma.tenant.findUniqueOrThrow({
        where: { id: tenant.id },
        select: { pdksQrInCode: true, pdksQrOutCode: true },
    });

    const renew = args.includes("--yenile");
    // Demo firması kod girilmemişse sunucu .env'deki kodları kullanır; istenmedikçe değiştirilmez
    if (!renew && tenant.id === TEMPLATE_TENANT_ID && !codes.pdksQrInCode) {
        console.log(`${tenant.name}: sunucu .env'deki PDKS_QR_CODE / PDKS_QR_OUT_CODE kullanılıyor.`);
        console.log("Firmaya özel kod üretmek için: npm run tenant -- qr demo --yenile");
        return;
    }

    if (renew || !codes.pdksQrInCode || !codes.pdksQrOutCode) {
        codes = await prisma.tenant.update({
            where: { id: tenant.id },
            data: { pdksQrInCode: newQrCode(slug, "giris"), pdksQrOutCode: newQrCode(slug, "cikis") },
            select: { pdksQrInCode: true, pdksQrOutCode: true },
        });
        console.log("Yeni QR kodları üretildi. Eski basılı QR'lar artık geçersiz.");
    }

    console.log(`${tenant.name} · ÇSYS QR kodları (bu yazıları QR'a çevirip basın):`);
    console.log(`  Giriş: ${codes.pdksQrInCode}`);
    console.log(`  Çıkış: ${codes.pdksQrOutCode}`);
}

async function setModules(args: string[]) {
    const slug = parseSlug(args[0]);
    const modules = parseModules(args[1]);
    const tenant = await findTenant(slug);
    const before = tenant.modules.map((item) => item.moduleCode);

    const added = modules.filter((code) => !before.includes(code));
    const removed = before.filter((code) => !(modules as string[]).includes(code));

    // Tek işlem: ya hepsi olur ya hiçbiri
    await prisma.$transaction([
        prisma.tenantModule.deleteMany({
            where: { tenantId: tenant.id, moduleCode: { notIn: modules } },
        }),
        prisma.tenantModule.createMany({
            data: added.map((moduleCode) => ({ tenantId: tenant.id, moduleCode })),
            skipDuplicates: true,
        }),
    ]);

    console.log(`${tenant.name} modülleri güncellendi.`);
    console.log(`  Açılan: ${added.join(", ") || "-"}`);
    console.log(`  Kapanan: ${removed.join(", ") || "-"}`);
}

async function setActive(args: string[], isActive: boolean) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    await prisma.tenant.update({ where: { id: tenant.id }, data: { isActive } });
    console.log(
        isActive
            ? `${tenant.name} aktif edildi (${tenant._count.users} kişi).`
            : `${tenant.name} pasife alındı; ${tenant._count.users} kişinin girişi kapandı.`,
    );
}

async function main() {
    const [command, ...args] = process.argv.slice(2);

    switch (command) {
        case "list":
            return list();
        case "moduller":
            return listModules();
        case "create":
            return create(args);
        case "set-modules":
            return setModules(args);
        case "deactivate":
            return setActive(args, false);
        case "activate":
            return setActive(args, true);
        case "qr":
            return qr(args);
        default:
            throw new Error(USAGE);
    }
}

main()
    .catch((error: unknown) => {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });