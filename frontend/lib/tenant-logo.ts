import { API_URL } from "@/lib/api";
import { getSessionUser } from "@/lib/auth-storage";

/** Firma logosunun tam adresi; firma logo yüklememişse null */
export function tenantLogoSrc(logoUrl: string | null | undefined): string | null {
  return logoUrl ? `${API_URL}${logoUrl}` : null;
}

/** Logonun boyutu (yüzde). backend/src/utils/tenant-logo-storage.ts ile aynı */
export const LOGO_SCALE = { min: 50, max: 250, step: 5, default: 100, forNew: 150 } as const;

/** Menüde / üst çubukta logonun sığacağı kutu (piksel). Üst çubuk alçak: orada en fazla 120×36. */
export function menuLogoBox(scale: number | undefined, compact = false): { maxWidth: string; maxHeight: number } {
  const ratio = (scale ?? LOGO_SCALE.default) / 100;
  const width = compact ? Math.min(120, 96 * ratio) : 96 * ratio;
  const height = compact ? Math.min(36, 24 * ratio) : 24 * ratio;
  return { maxWidth: `min(100%, ${Math.round(width)}px)`, maxHeight: Math.round(height) };
}

/** Ziyaretçi PDF bandında logonun sığacağı kutu: boyut ayarını izler, bandı taşırmasın diye en fazla 1,5 kat */
export function pdfLogoBox(scale: number | undefined): { width: number; height: number } {
  const ratio = Math.min(1.5, (scale ?? LOGO_SCALE.default) / 100);
  return { width: Math.round(110 * ratio), height: Math.round(32 * ratio) };
}

export type ExportLogo = {
  /** data:image/...;base64,... */
  dataUrl: string;
  /** Excel için yalnız base64 kısmı */
  base64: string;
  extension: "png" | "jpeg";
  width: number;
  height: number;
};

/**
 * Çıktılarda (PDF / Excel) kullanılacak firma logosu. Oturumdaki firmanın logosu
 * yoksa ya da indirilemezse null döner; çıktı logosuz devam eder.
 */
export async function loadTenantLogoForExport(): Promise<ExportLogo | null> {
  const src = tenantLogoSrc(getSessionUser()?.tenant?.logoUrl);
  if (!src) return null;
  try {
    const response = await fetch(src);
    if (!response.ok) return null;
    const blob = await response.blob();
    const extension = blob.type === "image/jpeg" ? "jpeg" : "png";
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => reject(new Error("Logo açılamadı"));
      image.src = dataUrl;
    });
    return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(",") + 1), extension, ...size };
  } catch {
    return null;
  }
}

/** Logoyu verilen kutuya sığdırır (oran korunur) */
export function fitLogo(logo: { width: number; height: number }, maxWidth: number, maxHeight: number) {
  const scale = Math.min(maxWidth / logo.width, maxHeight / logo.height);
  return { width: Math.round(logo.width * scale), height: Math.round(logo.height * scale) };
}
