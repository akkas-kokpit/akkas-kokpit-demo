import { API_URL } from "@/lib/api";
import { getSessionUser } from "@/lib/auth-storage";

/** Firma logosunun tam adresi; firma logo yüklememişse null */
export function tenantLogoSrc(logoUrl: string | null | undefined): string | null {
  return logoUrl ? `${API_URL}${logoUrl}` : null;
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
