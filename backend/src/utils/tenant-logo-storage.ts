import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Firma logoları. Operasyon ekibi firmayı tanımlarken yükler:
 *   npm run tenant -- set-logo <kısa-ad> <dosya.png>
 * Menüde ve çıktılarda (ziyaretçi PDF / Excel) gösterilir. Adresleri giriş
 * gerektirmez; dosya adları rastgele olduğu için tahmin edilemez.
 * Sunucuda /app/uploads altına düşer.
 */
export const TENANT_LOGO_DIR = path.resolve(
    process.env.TENANT_LOGO_DIR ?? "uploads/tenant-logos",
);

mkdirSync(TENANT_LOGO_DIR, { recursive: true });

/** Logo en fazla 1 MB */
export const TENANT_LOGO_MAX_SIZE = 1024 * 1024;

/** Logonun menüdeki boyutu (yüzde); 100: en fazla 96×24 piksel */
export const TENANT_LOGO_SCALE = { min: 50, max: 250, default: 100 } as const;

/** Yüklenen dosyaların adı: logo-<rastgele>.png ya da .jpg */
const STORED_NAME = /^logo-[0-9a-f-]{36}\.(png|jpg)$/;

export function isTenantLogoStoredName(value: string): boolean {
    return STORED_NAME.test(value);
}

export function tenantLogoPath(storedName: string): string {
    return path.join(TENANT_LOGO_DIR, path.basename(storedName));
}

/** Uygulamanın kullandığı adres (API adresinin arkasına eklenir); logo yoksa null */
export function tenantLogoUrl(storedName: string | null | undefined): string | null {
    return storedName ? `/tenant-logos/${storedName}` : null;
}

export async function saveTenantLogo(buffer: Buffer, ext: "png" | "jpg"): Promise<string> {
    const storedName = `logo-${randomUUID()}.${ext}`;
    await writeFile(tenantLogoPath(storedName), buffer);
    return storedName;
}

export async function deleteTenantLogo(storedName: string | null | undefined): Promise<void> {
    if (!storedName || !isTenantLogoStoredName(storedName)) return;
    await unlink(tenantLogoPath(storedName)).catch(() => undefined);
}
