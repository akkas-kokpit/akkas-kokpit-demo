import { prisma } from "../config/env.js";
import { ADMIN_PERMISSIONS } from "../constants/admin-permissions.js";

/** Demo firması: sunucu .env'deki ortak ayarları (SMTP, QR kodları...) kullanan firma */
export const TEMPLATE_TENANT_ID = 1;

/**
 * Yeni açılan firmanın başlangıç rolleri:
 * - Admin: çalışan sayfaları dışındaki bütün yetkilerle açılır. Firmanın almadığı
 *   modüllerin yetkileri zaten görünmez; sonradan açılan modül Admin'e hemen açılır.
 * - Çalışan: yetkisiz açılır (yalnız herkese açık Ana sayfa). Yeni eklenen kişiler
 *   bu rolü otomatik alır (default-role.ts); neleri göreceğini firmanın Admin'i
 *   Yetkilendirme ekranından seçer.
 * Diğer rolleri (Araç yöneticisi, Satış yöneticisi...) firmanın Admin'i kendisi açar.
 * Firmada zaten rol varsa hiçbir şey yapmaz. Oluşturulan rol sayısını döner.
 */
export async function createDefaultRoles(tenantId: number): Promise<number> {
    if (tenantId === TEMPLATE_TENANT_ID) return 0;

    const existing = await prisma.role.count({ where: { tenantId } });
    if (existing > 0) return 0;

    await prisma.$transaction([
        prisma.role.create({
            data: {
                tenantId,
                name: "Admin",
                isSystem: true,
                permissions: {
                    create: ADMIN_PERMISSIONS.map((permission) => ({ permission })),
                },
            },
        }),
        prisma.role.create({
            data: { tenantId, name: "Çalışan", isSystem: false },
        }),
    ]);

    return 2;
}

/**
 * Firmanın Admin rolüne çalışan sayfaları dışındaki bütün yetkileri verir:
 * eksik olanları ekler, var olanlara dokunmaz. Eklenen yetki sayısını döner.
 * Kullanım: npm run tenant -- admin-yetkileri <kısa-ad>
 */
export async function grantAllPermissionsToAdmin(tenantId: number): Promise<number> {
    const admin = await prisma.role.findFirst({
        where: { tenantId, isSystem: true },
        select: { id: true, permissions: { select: { permission: true } } },
    });
    if (!admin) throw new Error("Bu firmada Admin rolü bulunamadı.");

    const current = new Set(admin.permissions.map(({ permission }) => permission));
    const missing = ADMIN_PERMISSIONS.filter((permission) => !current.has(permission));
    if (missing.length > 0) {
        await prisma.rolePermission.createMany({
            data: missing.map((permission) => ({ roleId: admin.id, permission })),
            skipDuplicates: true,
        });
    }
    return missing.length;
}