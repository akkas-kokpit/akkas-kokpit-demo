import { prisma } from "../config/env.js";

/** Yeni firmaya rolleri kopyalanan şablon firma (Demo) */
export const TEMPLATE_TENANT_ID = 1;

/**
 * Yeni açılan firmaya şablon firmanın rollerini (Admin, Çalışan, Araç
 * yöneticisi...) izinleriyle birlikte kopyalar. Firmanın admini sonra
 * Yetkilendirme ekranından kendi rollerini düzenler.
 * Firmada zaten rol varsa hiçbir şey yapmaz. Kopyalanan rol sayısını döner.
 */
export async function copyTemplateRoles(tenantId: number): Promise<number> {
    if (tenantId === TEMPLATE_TENANT_ID) return 0;

    const existing = await prisma.role.count({ where: { tenantId } });
    if (existing > 0) return 0;

    const templateRoles = await prisma.role.findMany({
        where: { tenantId: TEMPLATE_TENANT_ID },
        select: {
            name: true,
            isSystem: true,
            permissions: { select: { permission: true } },
        },
        orderBy: { id: "asc" },
    });

    await prisma.$transaction(
        templateRoles.map((role) =>
            prisma.role.create({
                data: {
                    tenantId,
                    name: role.name,
                    isSystem: role.isSystem,
                    permissions: {
                        create: role.permissions.map(({ permission }) => ({ permission })),
                    },
                },
            }),
        ),
    );

    return templateRoles.length;
}