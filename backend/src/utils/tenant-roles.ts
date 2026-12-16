import { prisma } from "../config/env.js";

/** Yeni firmaya rolleri kopyalanan şablon firma (Demo) */
export const TEMPLATE_TENANT_ID = 1;

/**
 * Yeni açılan firmaya şablon firmanın Admin ve Çalışan rollerini izinleriyle
 * birlikte kopyalar. Diğer rolleri (Araç yöneticisi, Satış yöneticisi...)
 * firmanın admini Yetkilendirme ekranından kendisi açar.
 * Firmada zaten rol varsa hiçbir şey yapmaz. Kopyalanan rol sayısını döner.
 */
export async function copyTemplateRoles(tenantId: number): Promise<number> {
    if (tenantId === TEMPLATE_TENANT_ID) return 0;

    const existing = await prisma.role.count({ where: { tenantId } });
    if (existing > 0) return 0;

    const templateRoles = await prisma.role.findMany({
        // Sadece Admin (sistem rolü) ve Çalışan; diğer rolleri firma kendisi açar.
        // Çalışan şart: yeni eklenen kişiler bu rolü otomatik alır (default-role.ts).
        where: {
            tenantId: TEMPLATE_TENANT_ID,
            OR: [{ isSystem: true }, { name: "Çalışan" }],
        },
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