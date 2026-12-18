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
 *   npm run tenant -- admin-yetkileri <kısa-ad>
 *   npm run tenant -- baslangic-listeleri <kısa-ad>
 *
 * E-posta (firmanın mail hesabı; firma kendisi göremez / değiştiremez):
 *   npm run tenant -- set-mail <kısa-ad> --host <sunucu> --port <587|465|25> --gonderen-adi "<Ad>"
 *                     --gonderen-adres <adres> [--kullanici <kullanıcı>] [--ssl] [--sifresiz]
 *   npm run tenant -- mail <kısa-ad>
 *   npm run tenant -- test-mail <kısa-ad> <alıcı adres>
 *   npm run tenant -- remove-mail <kısa-ad>
 * Şifre komuta yazılmaz; komut sorar (yazarken ekranda görünmez).
 *
 * KVKK aydınlatma metni:
 *   npm run tenant -- set-kvkk <kısa-ad> --unvan "<Veri sorumlusu unvanı>" --adres "<Adres>" --eposta <adres>
 *   npm run tenant -- set-kvkk-metin <kısa-ad> <dosya.txt> [--baslik "<Başlık>"]
 *   npm run tenant -- kvkk <kısa-ad>
 * Firmanın kendi metni yoksa Koqpit şablon metni bu bilgilerle gösterilir.
 *
 * Firma logosu (firmanın gönderdiği PNG ya da JPG; menüde ve çıktılarda görünür):
 *   npm run tenant -- set-logo <kısa-ad> <dosya.png>
 *   npm run tenant -- remove-logo <kısa-ad>
 * Sunucuda dosya önce konteynere kopyalanır: docker cp logo.png <konteyner>:/tmp/logo.png
 *
 * Firmanın ilk yöneticisi: npm run create:user -- <Ad> <Soyad> <e-posta> ADMIN <kısa-ad>
 */
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline";

import { prisma } from "../config/env.js";
import { DISCLOSURE } from "../content/disclosure.js";
import { buildTemplateDisclosure } from "../content/disclosure-template.js";
import {
    isTenantModuleCode,
    TENANT_MODULE_CODES,
    TENANT_MODULES,
    type TenantModuleCode,
} from "../constants/tenant-modules.js";
import { decrypt, encrypt } from "../utils/crypto.js";
import { ALLOWED_SMTP_PORTS, createMailTransport } from "../utils/mailer.js";
import { detectSignatureImageType, readSignatureImageSize } from "../utils/signature-storage.js";
import {
    deleteTenantLogo,
    saveTenantLogo,
    TENANT_LOGO_MAX_SIZE,
} from "../utils/tenant-logo-storage.js";
import { createDefaultLists, type DefaultListCounts } from "../utils/tenant-defaults.js";
import {
    createDefaultRoles,
    grantAllPermissionsToAdmin,
    TEMPLATE_TENANT_ID,
} from "../utils/tenant-roles.js";

const USAGE = `Kullanım:
  npm run tenant -- list
  npm run tenant -- moduller
  npm run tenant -- create <kısa-ad> "<Firma adı>" <modül,modül,...|hepsi>
  npm run tenant -- set-modules <kısa-ad> <modül,modül,...|hepsi|hicbiri>
  npm run tenant -- deactivate <kısa-ad>
  npm run tenant -- activate <kısa-ad>
  npm run tenant -- qr <kısa-ad> [--yenile]
  npm run tenant -- admin-yetkileri <kısa-ad>
  npm run tenant -- baslangic-listeleri <kısa-ad>
  npm run tenant -- set-mail <kısa-ad> --host <sunucu> --port <587|465|25> --gonderen-adi "<Ad>"
                    --gonderen-adres <adres> [--kullanici <kullanıcı>] [--ssl] [--sifresiz]
  npm run tenant -- mail <kısa-ad>
  npm run tenant -- test-mail <kısa-ad> <alıcı adres>
  npm run tenant -- remove-mail <kısa-ad>
  npm run tenant -- set-kvkk <kısa-ad> --unvan "<Veri sorumlusu unvanı>" --adres "<Adres>" --eposta <adres>
  npm run tenant -- set-kvkk-metin <kısa-ad> <dosya.txt> [--baslik "<Başlık>"]
  npm run tenant -- kvkk <kısa-ad>
  npm run tenant -- set-logo <kısa-ad> <dosya.png|dosya.jpg>
  npm run tenant -- remove-logo <kısa-ad>`;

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
            mailSettings: { select: { fromAddress: true } },
        },
    });
    for (const tenant of tenants) {
        const modules = tenant.modules.map((m) => m.moduleCode).join(", ") || "(modül yok)";
        const mail = tenant.mailSettings
            ? tenant.mailSettings.fromAddress
            : tenant.id === TEMPLATE_TENANT_ID
                ? "sunucu .env (SMTP_*)"
                : "GİRİLMEDİ (e-posta gitmez)";
        console.log(
            `#${tenant.id} ${tenant.slug} · ${tenant.name} · ${tenant.isActive ? "aktif" : "PASİF"} · ${tenant._count.users} kişi`,
        );
        console.log(`    Modüller: ${modules}`);
        console.log(`    E-posta: ${mail}`);
        console.log(`    Logo: ${tenant.logoFile ? "var" : "yok (menüde firma adı yazar)"}`);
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

    // Başlangıç rolleri: Admin (bütün yetkiler) ve Çalışan (yetkileri Admin seçer)
    const roleCount = await createDefaultRoles(tenant.id);
    // Başlangıç listeleri: ziyaret amaçları, kargo firmaları, paket türleri, demirbaş kategorileri
    const lists = await createDefaultLists(tenant.id);

    console.log(`Firma oluşturuldu: #${tenant.id} ${tenant.slug} · ${tenant.name}`);
    console.log(`Roller: ${roleCount} rol oluşturuldu (Admin ve Çalışan; Çalışan'ın yetkilerini firmanın Admin'i seçer)`);
    console.log(`Modüller: ${modules.join(", ") || "(modül yok)"}`);
    console.log(`Başlangıç listeleri: ${describeLists(lists)}`);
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

function describeLists(lists: DefaultListCounts): string {
    return [
        `${lists.visitPurposes} ziyaret amacı`,
        `${lists.shipmentCarriers} kargo firması`,
        `${lists.packageTypes} paket türü`,
        `${lists.assetCategories} demirbaş kategorisi`,
    ].join(", ");
}

/** Önceden açılmış firmaya başlangıç listelerinde eksik olanları ekler */
async function defaultLists(args: string[]) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    const lists = await createDefaultLists(tenant.id);
    const total = lists.visitPurposes + lists.shipmentCarriers + lists.packageTypes + lists.assetCategories;
    console.log(
        total > 0
            ? `${tenant.name} başlangıç listelerine eklendi: ${describeLists(lists)}.`
            : `${tenant.name} başlangıç listelerinde eksik yok.`,
    );
}

/** Firmanın Admin rolüne eksik yetkileri ekler (çalışan sayfaları hariç) */
async function adminPermissions(args: string[]) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    const added = await grantAllPermissionsToAdmin(tenant.id);
    console.log(
        added > 0
            ? `${tenant.name} Admin rolüne ${added} yetki eklendi. Firmanın açık modüllerinin bütün sayfaları Admin'e açık.`
            : `${tenant.name} Admin rolünde eksik yetki yok.`,
    );
}

/* ---------------------------- E-posta ayarı ---------------------------- */

/** --anahtar değer biçimindeki seçenekler; değeri olmayanlar (ör. --ssl) true */
function parseOptions(args: string[]): Map<string, string | true> {
    const options = new Map<string, string | true>();
    for (let i = 0; i < args.length; i++) {
        const arg = args[i]!;
        if (!arg.startsWith("--")) continue;
        const next = args[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
            options.set(arg.slice(2), next);
            i++;
        } else {
            options.set(arg.slice(2), true);
        }
    }
    return options;
}

function textOption(options: Map<string, string | true>, name: string): string | undefined {
    const value = options.get(name);
    return typeof value === "string" ? value.trim() : undefined;
}

const EMAIL_PATTERN = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const HOST_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

/** Şifreyi ekranda göstermeden sorar */
async function askHidden(question: string): Promise<string> {
    const { stdin, stdout } = process;

    // Komut başka bir yerden besleniyorsa (ör. echo ... |) ilk satır şifredir
    if (!stdin.isTTY) {
        const reader = createInterface({ input: stdin });
        for await (const line of reader) {
            reader.close();
            return line;
        }
        return "";
    }

    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    return new Promise((resolve, reject) => {
        let value = "";
        const finish = () => {
            stdin.off("data", onData);
            stdin.setRawMode(false);
            stdin.pause();
            stdout.write("\n");
        };
        const onData = (chunk: string) => {
            for (const char of chunk) {
                if (char === "\r" || char === "\n") {
                    finish();
                    resolve(value);
                    return;
                }
                if (char === "\u0003") {
                    finish();
                    reject(new Error("İptal edildi."));
                    return;
                }
                if (char === "\u007f" || char === "\b") {
                    value = value.slice(0, -1);
                } else {
                    value += char;
                }
            }
        };
        stdin.on("data", onData);
    });
}

async function setMail(args: string[]) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    const options = parseOptions(args.slice(1));

    const host = textOption(options, "host")?.toLowerCase();
    const port = Number(textOption(options, "port"));
    const fromName = textOption(options, "gonderen-adi");
    const fromAddress = textOption(options, "gonderen-adres")?.toLowerCase();
    const noAuth = options.has("sifresiz");
    const username = noAuth ? null : textOption(options, "kullanici") || fromAddress || null;

    if (!host || !HOST_PATTERN.test(host)) {
        throw new Error("--host geçersiz (ör. smtp.office365.com).");
    }
    if (!(ALLOWED_SMTP_PORTS as readonly number[]).includes(port)) {
        throw new Error(`--port ${ALLOWED_SMTP_PORTS.join(", ")} olabilir (Office 365 ve Gmail için 587).`);
    }
    if (!fromName || fromName.length > 100) {
        throw new Error('--gonderen-adi gerekli (ör. "Loris İK"), en fazla 100 karakter.');
    }
    if (!fromAddress || !EMAIL_PATTERN.test(fromAddress)) {
        throw new Error("--gonderen-adres geçerli bir e-posta adresi olmalı.");
    }
    // 465 baştan şifreli; 587 / 25 STARTTLS ile şifrelenir
    const secure = options.has("ssl") || port === 465;

    const existing = await prisma.tenantMailSettings.findUnique({ where: { tenantId: tenant.id } });

    let passwordEnc: string | null = null;
    if (username) {
        const keep = Boolean(existing?.passwordEnc) && existing?.username === username;
        const answer = await askHidden(
            keep
                ? `${username} şifresi (boş bırakırsanız kayıtlı şifre kalır): `
                : `${username} şifresi: `,
        );
        if (answer) {
            passwordEnc = encrypt(answer);
        } else if (keep) {
            passwordEnc = existing?.passwordEnc ?? null;
        } else {
            throw new Error("Şifre girilmedi. Kimlik doğrulamasız sunucu için --sifresiz kullanın.");
        }
    }

    const data = { host, port, secure, username, passwordEnc, fromName, fromAddress };
    await prisma.tenantMailSettings.upsert({
        where: { tenantId: tenant.id },
        create: { tenantId: tenant.id, ...data },
        update: data,
    });

    console.log(`${tenant.name} mail ayarı kaydedildi.`);
    console.log(`  Gönderen: ${fromName} <${fromAddress}>`);
    console.log(`  Sunucu: ${host}:${port}${secure ? " (SSL)" : ""}${username ? ` · kullanıcı ${username}` : " · şifresiz"}`);
    console.log(`Denemek için: npm run tenant -- test-mail ${tenant.slug} <kendi adresiniz>`);
}

async function showMail(args: string[]) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    const settings = await prisma.tenantMailSettings.findUnique({ where: { tenantId: tenant.id } });

    if (!settings) {
        console.log(
            tenant.id === TEMPLATE_TENANT_ID
                ? `${tenant.name}: firma mail ayarı yok, sunucu .env'deki SMTP_* ayarı kullanılıyor.`
                : `${tenant.name}: mail ayarı GİRİLMEDİ, bu firmadan e-posta gitmez.`,
        );
        return;
    }
    console.log(`${tenant.name} mail ayarı:`);
    console.log(`  Gönderen: ${settings.fromName} <${settings.fromAddress}>`);
    console.log(`  Sunucu: ${settings.host}:${settings.port}${settings.secure ? " (SSL)" : ""}`);
    console.log(`  Kullanıcı: ${settings.username ?? "(şifresiz)"}${settings.passwordEnc ? " · şifre kayıtlı" : ""}`);
    console.log(`  Son değişiklik: ${settings.updatedAt.toLocaleString("tr-TR")}`);
}

async function removeMail(args: string[]) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    const { count } = await prisma.tenantMailSettings.deleteMany({ where: { tenantId: tenant.id } });
    console.log(
        count
            ? `${tenant.name} mail ayarı silindi.${tenant.id === TEMPLATE_TENANT_ID ? " Sunucu .env'deki ayar kullanılacak." : " Bu firmadan artık e-posta gitmez."}`
            : `${tenant.name} için kayıtlı mail ayarı yoktu.`,
    );
}

/** Gönderim hatasını anlaşılır bir cümleye çevirir */
function explainMailError(error: unknown): string {
    const code = (error as { code?: string } | null)?.code;
    const message = error instanceof Error ? error.message : String(error);
    switch (code) {
        case "EAUTH":
            return `Kullanıcı adı ya da şifre kabul edilmedi. Office 365'te bu hesap için "SMTP AUTH" açık olmalı. (${message})`;
        case "EDNS":
        case "ENOTFOUND":
            return `Sunucu adı bulunamadı, --host'u kontrol edin. (${message})`;
        case "ETIMEDOUT":
        case "ECONNECTION":
        case "ESOCKET":
        case "ECONNREFUSED":
            return `Sunucuya bağlanılamadı; sunucu adı, port ve --ssl ayarını kontrol edin. (${message})`;
        case "EENVELOPE":
            return `Sunucu gönderen ya da alıcı adresini kabul etmedi; gönderen adres bu hesaba ait olmalı. (${message})`;
        default:
            return message;
    }
}

async function testMail(args: string[]) {
    const slug = parseSlug(args[0]);
    const to = args[1]?.trim();
    if (!to || !EMAIL_PATTERN.test(to)) throw new Error("Kullanım: npm run tenant -- test-mail <kısa-ad> <alıcı adres>");
    const tenant = await findTenant(slug);
    const settings = await prisma.tenantMailSettings.findUnique({ where: { tenantId: tenant.id } });
    if (!settings) {
        throw new Error(`${tenant.name} için mail ayarı yok. Önce: npm run tenant -- set-mail ${tenant.slug} ...`);
    }

    const transporter = createMailTransport({
        host: settings.host,
        port: settings.port,
        secure: settings.secure,
        username: settings.username,
        password: settings.passwordEnc ? decrypt(settings.passwordEnc) : null,
    });

    console.log(`${settings.host}:${settings.port} sunucusuna bağlanılıyor...`);
    try {
        await transporter.verify();
        await transporter.sendMail({
            from: { name: settings.fromName, address: settings.fromAddress },
            to,
            subject: `Koqpit · ${tenant.name} test e-postası`,
            text: `Bu bir deneme e-postasıdır. ${tenant.name} firmasının Koqpit e-posta ayarı çalışıyor.`,
            html: `<p style="font-family:Segoe UI,Arial,sans-serif;font-size:14px">Bu bir deneme e-postasıdır. <b>${tenant.name}</b> firmasının Koqpit e-posta ayarı çalışıyor.</p>`,
        });
    } catch (error) {
        throw new Error(`Test e-postası gönderilemedi: ${explainMailError(error)}`);
    } finally {
        transporter.close();
    }
    console.log(`Test e-postası gönderildi → ${to}. Gelen kutusunu (ve gereksiz klasörünü) kontrol edin.`);
}

/* ------------------------- KVKK aydınlatma metni ------------------------- */

/** Veri sorumlusu bilgileri: kendi metni olmayan firmada şablon metin bunlarla dolar */
async function setKvkk(args: string[]) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    const options = parseOptions(args.slice(1));

    const legalName = textOption(options, "unvan");
    const legalAddress = textOption(options, "adres");
    const kvkkEmail = textOption(options, "eposta")?.toLowerCase();

    if (!legalName || legalName.length > 500) throw new Error('--unvan gerekli (ör. "Loris Danışmanlık A.Ş.").');
    if (!legalAddress || legalAddress.length > 500) throw new Error("--adres gerekli.");
    if (!kvkkEmail || !EMAIL_PATTERN.test(kvkkEmail)) throw new Error("--eposta geçerli bir e-posta adresi olmalı.");

    await prisma.tenant.update({
        where: { id: tenant.id },
        data: { legalName, legalAddress, kvkkEmail },
    });

    console.log(`${tenant.name} KVKK bilgileri kaydedildi.`);
    console.log(`  Veri sorumlusu: ${legalName}`);
    console.log(`  Adres: ${legalAddress}`);
    console.log(`  E-posta: ${kvkkEmail}`);
    console.log(`Hangi metnin gösterildiğine bakmak için: npm run tenant -- kvkk ${tenant.slug}`);
}

/** Firmanın kendi metnini dosyadan yükler; yeni sürüm olur, çalışanlar yeniden okur */
async function setKvkkText(args: string[]) {
    const slug = parseSlug(args[0]);
    const file = args[1];
    if (!file || file.startsWith("--")) throw new Error(USAGE);
    const tenant = await findTenant(slug);
    const options = parseOptions(args.slice(2));
    const title = textOption(options, "baslik") || DISCLOSURE.title;

    const body = (await readFile(file, "utf8")).replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim();
    if (body.length < 200) throw new Error("Metin çok kısa görünüyor; doğru dosyayı seçtiğinizden emin olun.");

    // Sürüm: bugünün tarihi + o gün kaçıncı yükleme olduğu (ör. 2026-12-17.1)
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
    const sameDay = await prisma.tenantDisclosure.count({
        where: { tenantId: tenant.id, version: { startsWith: `${today}.` } },
    });
    const version = `${today}.${sameDay + 1}`;

    await prisma.tenantDisclosure.create({
        data: { tenantId: tenant.id, version, title, body },
    });

    console.log(`${tenant.name} aydınlatma metni yüklendi: sürüm ${version}`);
    console.log(`  Başlık: ${title}`);
    console.log(`  ${body.length} karakter. Çalışanlar bir sonraki girişte yeni metni okuyacak.`);
}

/** Firma logosunu yükler (eskisinin yerine geçer) */
async function setLogo(args: string[]) {
    const slug = parseSlug(args[0]);
    const file = args[1];
    if (!file || file.startsWith("--")) throw new Error(USAGE);
    const tenant = await findTenant(slug);

    const buffer = await readFile(file);
    if (buffer.length > TENANT_LOGO_MAX_SIZE) {
        throw new Error("Logo en fazla 1 MB olabilir. Daha küçük bir dosya isteyin ya da küçültün.");
    }
    const ext = detectSignatureImageType(buffer);
    if (!ext) throw new Error("Logo PNG ya da JPG olmalı (SVG, PDF kabul edilmez).");
    const size = readSignatureImageSize(buffer, ext);
    if (size && (size.width < 120 || size.height < 40)) {
        throw new Error(`Logo çok küçük (${size.width}×${size.height}). En az 120×40 piksel olmalı.`);
    }

    const storedName = await saveTenantLogo(buffer, ext);
    await prisma.tenant.update({ where: { id: tenant.id }, data: { logoFile: storedName } });
    await deleteTenantLogo(tenant.logoFile);

    console.log(`${tenant.name} logosu yüklendi${size ? ` (${size.width}×${size.height}, ${ext.toUpperCase()})` : ""}.`);
    if (ext === "jpg") console.log("  Not: JPG'de zemin beyaz kalır; saydam zeminli PNG daha iyi görünür.");
    console.log("  Kullanıcılar sayfayı yenileyince menüde görünür.");
}

async function removeLogo(args: string[]) {
    const tenant = await findTenant(parseSlug(args[0]));
    if (!tenant.logoFile) {
        console.log(`${tenant.name} için yüklü logo yok.`);
        return;
    }
    await prisma.tenant.update({ where: { id: tenant.id }, data: { logoFile: null } });
    await deleteTenantLogo(tenant.logoFile);
    console.log(`${tenant.name} logosu kaldırıldı; menüde yine firma adı yazacak.`);
}

/** Firmanın şu an gördüğü metin hangisi */
async function showKvkk(args: string[]) {
    const slug = parseSlug(args[0]);
    const tenant = await findTenant(slug);
    const info = await prisma.tenant.findUniqueOrThrow({
        where: { id: tenant.id },
        select: { legalName: true, legalAddress: true, kvkkEmail: true },
    });
    const own = await prisma.tenantDisclosure.findFirst({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: "desc" },
        select: { version: true, title: true, createdAt: true },
    });

    console.log(`${tenant.name} KVKK bilgileri:`);
    console.log(`  Veri sorumlusu: ${info.legalName ?? "-"}`);
    console.log(`  Adres: ${info.legalAddress ?? "-"}`);
    console.log(`  E-posta: ${info.kvkkEmail ?? "-"}`);

    if (own) {
        console.log(`Gösterilen: firmanın kendi metni · sürüm ${own.version} · ${own.createdAt.toLocaleString("tr-TR")}`);
    } else if (tenant.id === TEMPLATE_TENANT_ID) {
        console.log(`Gösterilen: koddaki Akkaş metni · sürüm ${DISCLOSURE.version}`);
    } else if (info.legalName && info.legalAddress && info.kvkkEmail) {
        const text = buildTemplateDisclosure({
            firmName: tenant.name,
            legalName: info.legalName,
            legalAddress: info.legalAddress,
            kvkkEmail: info.kvkkEmail,
        });
        console.log(`Gösterilen: Koqpit şablon metni · sürüm ${text.version}`);
    } else {
        console.log("Gösterilen: YOK. Bilgiler eksik olduğu için aydınlatma penceresi açılmaz.");
        console.log(`Girmek için: npm run tenant -- set-kvkk ${tenant.slug} --unvan "..." --adres "..." --eposta ...`);
    }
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
        case "admin-yetkileri":
            return adminPermissions(args);
        case "baslangic-listeleri":
            return defaultLists(args);
        case "set-mail":
            return setMail(args);
        case "mail":
            return showMail(args);
        case "test-mail":
            return testMail(args);
        case "remove-mail":
            return removeMail(args);
        case "set-kvkk":
            return setKvkk(args);
        case "set-kvkk-metin":
            return setKvkkText(args);
        case "kvkk":
            return showKvkk(args);
        case "set-logo":
            return setLogo(args);
        case "remove-logo":
            return removeLogo(args);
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