/**
 * Firmalar ekranı (Koqpit firma yönetimi) form kuralları. Sunucudaki
 * kurallarla aynıdır (backend/src/schemas/platform.schema.ts); ekran hatayı
 * kaydetmeden önce gösterir, sunucu yine de ayrıca kontrol eder.
 * Her fonksiyon hata mesajı ya da sorun yoksa null döner.
 */

export const LIMITS = {
  tenantName: { min: 2, max: 100 },
  slug: { min: 2, max: 40 },
  personName: { max: 60 },
  email: { max: 200 },
  legalName: { min: 2, max: 500 },
  legalAddress: { min: 5, max: 500 },
  disclosureTitle: { min: 5, max: 200 },
  disclosureBody: { min: 200, max: 100_000 },
  smtpHost: { max: 200 },
  fromName: { max: 100 },
  password: { max: 200 },
} as const;

export const SMTP_PORTS = [587, 465, 25, 2525] as const;
export const SMTP_HOST_PATTERN =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Harfle başlar; harf, boşluk, nokta, kesme ve tire */
export const PERSON_NAME_PATTERN = /^\p{L}[\p{L}\p{M} .'’-]*$/u;
export const EMAIL_PATTERN =
  /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:]{2,}$/;

type Rule = (value: string) => string | null;

export const validateTenantName: Rule = (value) => {
  const text = value.trim();
  if (!text) return "Firma adı zorunlu.";
  if (text.length < LIMITS.tenantName.min)
    return `Firma adı en az ${LIMITS.tenantName.min} karakter olmalı.`;
  if (text.length > LIMITS.tenantName.max)
    return `Firma adı en fazla ${LIMITS.tenantName.max} karakter olabilir.`;
  return null;
};

export const validateSlug: Rule = (value) => {
  if (!value) return "Kısa ad zorunlu.";
  if (value.length < LIMITS.slug.min)
    return `Kısa ad en az ${LIMITS.slug.min} karakter olmalı.`;
  if (value.length > LIMITS.slug.max)
    return `Kısa ad en fazla ${LIMITS.slug.max} karakter olabilir.`;
  if (!SLUG_PATTERN.test(value)) {
    return "Kısa ad küçük harf, rakam ve tireden oluşmalı; tireyle başlayıp bitmemeli (ör. loris, demo-a).";
  }
  return null;
};

export function validatePersonName(label: "Ad" | "Soyad"): Rule {
  return (value) => {
    const text = value.trim();
    if (!text) return `${label} zorunlu.`;
    if (text.length > LIMITS.personName.max)
      return `${label} en fazla ${LIMITS.personName.max} karakter olabilir.`;
    if (!PERSON_NAME_PATTERN.test(text))
      return `${label} yalnız harf içerebilir.`;
    return null;
  };
}

export const validateEmail: Rule = (value) => {
  const text = value.trim();
  if (!text) return "E-posta zorunlu.";
  if (text.length > LIMITS.email.max)
    return `E-posta en fazla ${LIMITS.email.max} karakter olabilir.`;
  if (!EMAIL_PATTERN.test(text))
    return "Geçerli bir e-posta adresi yazın (ör. ad.soyad@firma.com).";
  return null;
};

export const validateLegalName: Rule = (value) => {
  const text = value.trim();
  if (!text) return "Unvan zorunlu.";
  if (text.length < LIMITS.legalName.min)
    return `Unvan en az ${LIMITS.legalName.min} karakter olmalı.`;
  if (text.length > LIMITS.legalName.max)
    return `Unvan en fazla ${LIMITS.legalName.max} karakter olabilir.`;
  return null;
};

export const validateLegalAddress: Rule = (value) => {
  const text = value.trim();
  if (!text) return "Adres zorunlu.";
  if (text.length < LIMITS.legalAddress.min)
    return "Adres çok kısa; açık adresi yazın.";
  if (text.length > LIMITS.legalAddress.max)
    return `Adres en fazla ${LIMITS.legalAddress.max} karakter olabilir.`;
  return null;
};

export const validateDisclosureTitle: Rule = (value) => {
  const text = value.trim();
  if (!text) return "Başlık zorunlu.";
  if (text.length < LIMITS.disclosureTitle.min)
    return `Başlık en az ${LIMITS.disclosureTitle.min} karakter olmalı.`;
  if (text.length > LIMITS.disclosureTitle.max)
    return `Başlık en fazla ${LIMITS.disclosureTitle.max} karakter olabilir.`;
  return null;
};

export const validateDisclosureBody: Rule = (value) => {
  const text = value.trim();
  if (!text) return "Metin zorunlu.";
  if (text.length < LIMITS.disclosureBody.min) {
    return `Metin çok kısa (${text.length} karakter); metnin tamamını yapıştırın. En az ${LIMITS.disclosureBody.min} karakter.`;
  }
  if (text.length > LIMITS.disclosureBody.max)
    return "Metin çok uzun (en fazla 100.000 karakter).";
  return null;
};

export const validateSmtpHost: Rule = (value) => {
  const text = value.trim();
  if (!text) return "Mail sunucusu zorunlu.";
  if (text.length > LIMITS.smtpHost.max)
    return `Mail sunucusu en fazla ${LIMITS.smtpHost.max} karakter olabilir.`;
  if (!SMTP_HOST_PATTERN.test(text))
    return "Sunucu adresi geçersiz (ör. smtp.office365.com); http:// ya da boşluk olmamalı.";
  return null;
};

export const validateFromName: Rule = (value) => {
  const text = value.trim();
  if (!text) return "Gönderen adı zorunlu.";
  if (text.length > LIMITS.fromName.max)
    return `Gönderen adı en fazla ${LIMITS.fromName.max} karakter olabilir.`;
  return null;
};

/** Hata listesinde dolu bir hata var mı */
export function hasErrors(errors: Record<string, string | null>): boolean {
  return Object.values(errors).some(Boolean);
}
