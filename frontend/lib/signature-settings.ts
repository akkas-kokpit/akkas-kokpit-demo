import { useEffect, useState } from "react";

import { API_URL, apiFetch } from "@/lib/api";

/**
 * Firmanın mail imzası ayarları (backend: /signature-settings). İmzanın
 * yerleşimi herkes için aynı, içeriği bu ayarlardan gelir. Boş alan imzada
 * görünmez. İmzayı üreten kod: lib/email-signature.ts
 */
export type SignatureSettings = {
  companyName: string | null;
  socialHandle: string | null;
  officePhone: string | null;
  website: string | null;
  websiteUrl: string | null;
  address: string | null;
  privacyNoticeUrl: string | null;
  instagramUrl: string | null;
  twitterUrl: string | null;
  facebookUrl: string | null;
  youtubeUrl: string | null;
  nameColor: string | null;
  lineColor: string | null;
  legalText: string | null;
  /** "asset:logo.png" = Koqpit'in /imza klasöründeki hazır dosya; diğerleri yüklenen dosya */
  logoFile: string | null;
  logoAlt: string | null;
  brandsFile: string | null;
  brandsAlt: string | null;
  sloganFile: string | null;
  sloganAlt: string | null;
};

/** logo: sağdaki logo · brands: geniş görsel 1 · slogan: geniş görsel 2 */
export type SignatureImageKind = "logo" | "brands" | "slogan";

/** Ayar formunda kaydedilen alanlar (görseller ayrı yüklenir) */
export type SignatureSettingsInput = Partial<
  Omit<SignatureSettings, "logoFile" | "brandsFile" | "sloganFile">
>;

// Sayfa başına bir kez sorulur; kaydedilince yenilenir
let cache: Promise<SignatureSettings | null> | null = null;

export function fetchSignatureSettings(): Promise<SignatureSettings | null> {
  cache ??= apiFetch<{ settings: SignatureSettings | null }>("/signature-settings")
    .then((response) => response.settings)
    .catch((error: unknown) => {
      cache = null;
      throw error;
    });
  return cache;
}

function remember(settings: SignatureSettings | null): SignatureSettings | null {
  cache = Promise.resolve(settings);
  return settings;
}

export async function saveSignatureSettings(
  input: SignatureSettingsInput,
): Promise<SignatureSettings | null> {
  const { settings } = await apiFetch<{ settings: SignatureSettings }>("/signature-settings", {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return remember(settings);
}

export async function uploadSignatureImage(
  kind: SignatureImageKind,
  file: File,
): Promise<SignatureSettings | null> {
  const form = new FormData();
  form.append("file", file);
  const { settings } = await apiFetch<{ settings: SignatureSettings }>(
    `/signature-settings/images/${kind}`,
    { method: "POST", body: form },
  );
  return remember(settings);
}

export async function removeSignatureImage(
  kind: SignatureImageKind,
): Promise<SignatureSettings | null> {
  const { settings } = await apiFetch<{ settings: SignatureSettings | null }>(
    `/signature-settings/images/${kind}`,
    { method: "DELETE" },
  );
  return remember(settings);
}

/**
 * İmzayı gösteren ekranlar için: ayarlar gelene kadar undefined,
 * firmada hiç ayar yoksa null.
 */
export function useSignatureSettings(): SignatureSettings | null | undefined {
  const [settings, setSettings] = useState<SignatureSettings | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    fetchSignatureSettings()
      .then((value) => {
        if (!cancelled) setSettings(value);
      })
      .catch(() => {
        if (!cancelled) setSettings(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return settings;
}

/** Backend adresi her zaman tam adres olsun: mail programları göreli adresi açamaz */
function absoluteApiUrl(): string {
  const base = API_URL.replace(/\/$/, "");
  if (/^https?:\/\//i.test(base) || typeof window === "undefined") return base;
  return `${window.location.origin}${base}`;
}

/**
 * Görselin imzadaki adresi. "asset:" ile başlayan hazır dosyalar Koqpit'in
 * /imza klasöründen, yüklenen görseller backend'den gelir.
 */
export function signatureImageUrl(file: string, assetBaseUrl: string): string {
  if (file.startsWith("asset:")) {
    return `${assetBaseUrl.replace(/\/$/, "")}/${file.slice("asset:".length)}`;
  }
  return `${absoluteApiUrl()}/signature-settings/files/${encodeURIComponent(file)}`;
}
