import { prisma } from "../config/env.js";
import { runWithTenant } from "./tenant-context.js";

/**
 * Arka plan işini (hatırlatma, otomatik kapatma, uyarı...) her aktif firma
 * için ayrı ayrı, o firmanın bağlamında çalıştırır. Böylece işin içindeki
 * sorgular da otomatik filtreden geçer: bir firmanın kaydı yüzünden başka
 * firmanın kişisine bildirim gitmez.
 *
 * Bir firmada hata olursa yazılır ve diğer firmalarla devam edilir.
 */
export async function forEachTenant(label: string, task: () => Promise<void>): Promise<void> {
    const tenants = await prisma.tenant.findMany({
        where: { isActive: true },
        select: { id: true, slug: true },
        orderBy: { id: "asc" },
    });
    for (const tenant of tenants) {
        try {
            await runWithTenant(tenant.id, task);
        } catch (error) {
            console.error(`[${label}] ${tenant.slug} firmasında çalışmadı:`, error);
        }
    }
}