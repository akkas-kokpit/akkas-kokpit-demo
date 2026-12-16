/**
 * Firma e-posta imzası.
 *
 * Kişinin bilgilerinden ve firmanın imza ayarlarından (lib/signature-settings.ts)
 * HTML imza üretir. Yerleşim herkes için aynı; firma adı, telefon, web sitesi,
 * adres, sosyal medya, renkler, görseller ve gizlilik metni ayarlardan gelir.
 * Ayarlarda boş bırakılan bölüm imzada görünmez.
 *
 * Tablo tabanlı ve satır içi stilli: Outlook, Gmail ve telefon uygulamalarında
 * aynı görünür. Görseller mailin içine gömülmez, mail açılınca adresinden yüklenir.
 */

import { signatureImageUrl, type SignatureSettings } from "@/lib/signature-settings";

export type SignaturePerson = {
  /** "Tuba Bulan" yazılsa da soyadı otomatik büyük harfe çevrilir: "Tuba BULAN" */
  fullName: string;
  /** Kişi kartındaki Soyadı alanı. Verilirse iki kelimelik soyadının tamamı büyük yazılır */
  lastName?: string | null;
  /** Türkçe unvan, ör. "Proje Uzman Yardımcısı" */
  titleTr?: string | null;
  /** İngilizce unvan, ör. "Project Specialist, Assistant" */
  titleEn?: string | null;
  /** Cep telefonu, ör. "05522262387" veya "0 552 226 23 87" */
  mobile?: string | null;
  email: string;
};

export type SignatureOptions = {
  /** Hazır görsellerin (ikonlar, "asset:" dosyaları) public adresi, sonunda / olmadan */
  assetBaseUrl: string;
  /** Firmanın imza ayarları; null ise sade imza: ad, unvan ve iletişim */
  settings: SignatureSettings | null;
  /** İmzanın genişliği (piksel). Varsayılan 640. */
  width?: number;
  /** En alttaki uzun gizlilik metni (ayarlarda varsa). Varsayılan: var.
   *  JPEG standardında bu metin resmin içinde değil, altında yazı olarak durur. */
  includeLegalText?: boolean;
};

/** Ayarlarda renk girilmemişse */
const DEFAULT_NAME_COLOR = "#222222";
const DEFAULT_LINE_COLOR = "#D0D0D0";

const COLORS = {
  text: "#333333",
  muted: "#6B6B6B",
};

const FONT = "Calibri, 'Segoe UI', Arial, Helvetica, sans-serif";

/** Firmanın gizlilik metni (JPEG'in altına yazı olarak da eklenir); yoksa boş */
export function signatureLegalText(settings: SignatureSettings | null | undefined): string {
  return settings?.legalText?.trim() ?? "";
}

// ---- Yardımcılar ----

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * "tuba bulan" -> "Tuba BULAN", "ayşe nur yılmaz" -> "Ayşe Nur YILMAZ".
 * Soyadı ayrıca verilirse (kişi kartındaki Soyadı alanı) tamamı büyük yazılır:
 * ("Ayşe Yılmaz Kaya", "Yılmaz Kaya") -> "Ayşe YILMAZ KAYA"
 */
export function formatSignatureName(fullName: string, lastName?: string | null): string {
  const upper = (s: string) => s.toLocaleUpperCase("tr-TR");
  const title = (s: string) => upper(s.charAt(0)) + s.slice(1).toLocaleLowerCase("tr-TR");
  const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);

  const all = words(fullName);
  if (all.length === 0) return "";
  const surname = words(lastName ?? "");
  // Soyadı verilmediyse ya da adın sonunda değilse eski kural: son kelime soyadı
  const endsWithSurname =
    surname.length > 0 &&
    surname.length < all.length &&
    upper(all.slice(-surname.length).join(" ")) === upper(surname.join(" "));
  const count = endsWithSurname ? surname.length : 1;
  return [...all.slice(0, -count).map(title), ...all.slice(-count).map(upper)].join(" ");
}

/** "05522262387" / "+90 552 226 2387" -> "0 552 226 23 87" */
export function formatTrPhone(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("90") && d.length === 12) d = d.slice(2);
  if (d.length === 10) d = "0" + d;
  if (d.length !== 11) return raw.trim();
  return `${d[0]} ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9, 11)}`;
}

function telHref(display: string): string {
  const d = display.replace(/\D/g, "");
  return "tel:+90" + d.replace(/^0/, "");
}

// ---- İmza ----

export function buildEmailSignature(
  person: SignaturePerson,
  { assetBaseUrl, settings, width = 640, includeLegalText = true }: SignatureOptions,
): string {
  const s = settings;
  const nameColor = s?.nameColor || DEFAULT_NAME_COLOR;
  const lineColor = s?.lineColor || DEFAULT_LINE_COLOR;
  const logoWidth = Math.round(width * 0.4);
  const asset = (file: string) => `${assetBaseUrl.replace(/\/$/, "")}/${file}`;
  const img = (file: string) => esc(signatureImageUrl(file, assetBaseUrl));

  const name = esc(formatSignatureName(person.fullName, person.lastName));
  // T: satırı herkes için aynı: firmanın santrali (ayarlarda varsa)
  const office = s?.officePhone?.trim() ?? "";
  const mobile = person.mobile ? formatTrPhone(person.mobile) : "";
  const email = person.email.trim();
  const websiteUrl = s?.websiteUrl?.trim() || "";
  const websiteText =
    s?.website?.trim() || websiteUrl.replace(/^https?:\/\//i, "").replace(/\/$/, "");

  const td = `font-family:${FONT};font-size:13px;color:${COLORS.text};line-height:20px;`;
  const label = `font-family:${FONT};font-size:13px;color:${nameColor};width:28px;min-width:28px;white-space:nowrap;padding:0 6px 0 0;vertical-align:top;line-height:20px;`;
  const link = `color:${COLORS.text};text-decoration:none;`;

  const row = (lbl: string, content: string) =>
    `<tr><td width="28" style="${label}">${lbl}</td><td style="${td}">${content}</td></tr>`;

  const contactRows = [
    office ? row("T:", `<a href="${telHref(office)}" style="${link}">${esc(office)}</a>`) : "",
    mobile ? row("M:", `<a href="${telHref(mobile)}" style="${link}">${esc(mobile)}</a>`) : "",
    row("@:", `<a href="mailto:${esc(email)}" style="${link}">${esc(email)}</a>`),
    websiteText
      ? row(
          "W:",
          websiteUrl
            ? `<a href="${esc(websiteUrl)}" style="${link}">${esc(websiteText)}</a>`
            : esc(websiteText),
        )
      : "",
    s?.address
      ? row(
          `<img src="${asset("konum.png")}" width="12" height="18" alt="" style="display:block;border:0;">`,
          `<span style="white-space:nowrap;">${esc(s.address)}</span>`,
        )
      : "",
  ].join("");

  const titles = [person.titleTr, person.titleEn]
    .filter((t): t is string => !!t && t.trim() !== "")
    .map((t) => esc(t.trim()))
    .join("<br>");

  // Sosyal medya: yalnız adresi girilen ikonlar; yanlarında firma adı ve kullanıcı adı
  const iconCell = (file: string, href: string | null | undefined, alt: string, padding: string) =>
    href
      ? `<td style="padding:${padding};"><a href="${esc(href)}" style="text-decoration:none;"><img src="${asset(file)}" width="22" height="22" alt="${alt}" style="display:inline-block;border:0;vertical-align:middle;"></a></td>`
      : "";
  const textCell = (text: string | null | undefined, padding: string) =>
    text
      ? `<td style="font-family:${FONT};font-size:13px;font-weight:bold;color:${COLORS.text};white-space:nowrap;padding:${padding};">${esc(text)}</td>`
      : "";
  const socialRows = [
    iconCell("instagram.png", s?.instagramUrl, "Instagram", "0 4px 6px 0") +
      iconCell("twitter.png", s?.twitterUrl, "Twitter", "0 8px 6px 0") +
      textCell(s?.companyName, "0 0 6px 0"),
    iconCell("facebook.png", s?.facebookUrl, "Facebook", "0 4px 0 0") +
      iconCell("youtube.png", s?.youtubeUrl, "YouTube", "0 8px 0 0") +
      textCell(s?.socialHandle, "0"),
  ]
    .filter(Boolean)
    .map((cells) => `<tr>${cells}</tr>`)
    .join("");
  const social = socialRows
    ? `<table cellpadding="0" cellspacing="0" border="0" role="presentation">${socialRows}</table>`
    : "";

  // Sağdaki logo (varsa); tıklanınca web sitesi açılır
  const logoImg = s?.logoFile
    ? `<img src="${img(s.logoFile)}" width="${logoWidth}" alt="${esc(s.logoAlt ?? "")}" style="display:block;border:0;width:${logoWidth}px;height:auto;">`
    : "";
  const logo = logoImg && websiteUrl ? `<a href="${esc(websiteUrl)}">${logoImg}</a>` : logoImg;
  const cols = logo ? 2 : 1;

  // Alttaki geniş görseller (varsa)
  const wideImage = (file: string | null | undefined, alt: string | null | undefined, top: string) => {
    if (!file) return "";
    const image = `<img src="${img(file)}" width="${width}" alt="${esc(alt ?? "")}" style="display:block;border:0;width:${width}px;max-width:100%;height:auto;">`;
    return `
  <tr>
    <td colspan="${cols}" style="padding-top:${top};">${websiteUrl ? `<a href="${esc(websiteUrl)}">${image}</a>` : image}</td>
  </tr>`;
  };
  const brands = wideImage(s?.brandsFile, s?.brandsAlt, "0");
  const slogan = wideImage(s?.sloganFile, s?.sloganAlt, "6px");

  const privacy = s?.privacyNoticeUrl
    ? `
  <tr>
    <td colspan="${cols}" style="font-family:${FONT};font-size:11px;font-style:italic;color:${COLORS.text};line-height:15px;padding-top:10px;">
      “Kişisel verilerinizin hukuka uygun olarak işlenmesine ve korunmasına özen gösteriyoruz.<br>
      Detaylı aydınlatma metnine <a href="${esc(s.privacyNoticeUrl)}" style="color:${nameColor};">buradan</a> ulaşabilirsiniz.”
    </td>
  </tr>`
    : "";

  const footerLink = websiteUrl
    ? `
  <tr>
    <td colspan="${cols}" style="font-family:${FONT};font-size:12px;padding-top:8px;">
      <a href="${esc(websiteUrl)}" style="color:${nameColor};">${esc(websiteUrl)}</a>
    </td>
  </tr>`
    : "";

  const legalText = includeLegalText ? signatureLegalText(s) : "";
  const legal = legalText
    ? `
  <tr>
    <td colspan="${cols}" style="font-family:${FONT};font-size:9px;color:#8A8A8A;line-height:12px;padding-top:12px;text-align:justify;">
      ${esc(legalText)}
    </td>
  </tr>`
    : "";

  const below = brands + slogan + privacy + footerLink + legal;
  // Ayırıcı çizgi yalnız altında bir şey varsa
  const line = below
    ? `
  <tr><td colspan="${cols}" style="padding:10px 0 8px 0;"><div style="height:3px;line-height:3px;font-size:0;background:${lineColor};">&nbsp;</div></td></tr>`
    : "";

  // Yerleşim: solda ad/unvan, onun sağında sosyal medya; iletişim satırları
  // ikisinin altından uzanır; logo en sağda; görseller ve metinler en altta.
  return `
<table cellpadding="0" cellspacing="0" border="0" role="presentation" width="${width}" style="width:${width}px;max-width:100%;border-collapse:collapse;font-family:${FONT};background:#ffffff;">
  <tr>
    <td style="vertical-align:top;padding:0 8px 0 0;">
      <table cellpadding="0" cellspacing="0" border="0" role="presentation" width="100%" style="border-collapse:collapse;">
        <tr>
          <td style="vertical-align:top;">
            <div style="font-family:${FONT};font-size:20px;font-weight:bold;color:${nameColor};line-height:26px;white-space:nowrap;">${name}</div>
            ${titles ? `<div style="font-family:${FONT};font-size:12px;color:${COLORS.muted};line-height:17px;padding-top:2px;">${titles}</div>` : ""}
          </td>
          ${social ? `<td style="vertical-align:top;text-align:left;padding-left:12px;">${social}</td>` : ""}
        </tr>
        <tr>
          <td colspan="2" style="padding-top:20px;">
            <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;">${contactRows}</table>
          </td>
        </tr>
      </table>
    </td>${logo ? `
    <td width="${logoWidth}" style="vertical-align:middle;width:${logoWidth}px;">${logo}</td>` : ""}
  </tr>${line}${below}
</table>`.trim();
}

/* ------------------------------------------------------------------ */
/* Tarayıcı yardımcıları (kopyala / indir)                             */
/* ------------------------------------------------------------------ */

/**
 * Görsellerin, mail okuyucuların açabileceği adresi.
 * .env'de NEXT_PUBLIC_SIGNATURE_ASSET_URL verilmezse Kokpit'in kendi
 * adresindeki /imza klasörü kullanılır (public/imza).
 */
export function signatureAssetBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SIGNATURE_ASSET_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (typeof window === "undefined") return "/imza";
  return `${window.location.origin}/imza`;
}

/** İmzayı tek başına açılabilen bir HTML sayfasına sarar (önizleme ve indirme için). */
export function signatureDocument(html: string): string {
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"></head><body style="margin:16px;background:#ffffff;">${html}</body></html>`;
}

/**
 * Biçimli kopyalama. navigator.clipboard yalnızca https'te çalışır;
 * Kokpit şu an http ile açıldığı için önce eski yöntemi kullanırız:
 * imzayı görünmez bir alana koyup seçer ve kopyalarız. Outlook'a
 * yapıştırınca biçim korunur.
 */
export async function copySignatureHtml(html: string): Promise<void> {
  const holder = document.createElement("div");
  holder.setAttribute("contenteditable", "true");
  holder.style.position = "fixed";
  holder.style.left = "-10000px";
  holder.style.top = "0";
  holder.style.background = "#ffffff";
  holder.innerHTML = html;
  document.body.appendChild(holder);

  const plain = holder.innerText;
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(holder);
  selection?.removeAllRanges();
  selection?.addRange(range);

  let ok = false;
  try {
    ok = document.execCommand("copy");
  } finally {
    selection?.removeAllRanges();
    holder.remove();
  }
  if (ok) return;

  if (navigator.clipboard && "ClipboardItem" in window) {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([plain], { type: "text/plain" }),
      }),
    ]);
    return;
  }
  throw new Error("Tarayıcı kopyalamaya izin vermedi.");
}

/** İmzayı "imza-tuba-bulan.htm" gibi bir dosya olarak indirir. */
export function downloadSignatureHtml(html: string, personName: string): void {
  const safe = personName
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u")
    .replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const blob = new Blob([signatureDocument(html)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `imza-${safe || "kisi"}.htm`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** JPEG standardı: 700 piksel genişlik, KVKK uzun metni resmin dışında. */
export const SIGNATURE_JPEG_WIDTH = 700;
const JPEG_PADDING = 16;

/** JPEG için imza: kenar boşluğuyla birlikte tam 700 piksel, uzun metin yok. */
export function buildSignatureForJpeg(
  person: SignaturePerson,
  assetBaseUrl: string,
  settings: SignatureSettings | null,
): string {
  return buildEmailSignature(person, {
    assetBaseUrl,
    settings,
    width: SIGNATURE_JPEG_WIDTH - JPEG_PADDING * 2,
    includeLegalText: false,
  });
}

/**
 * İmzayı JPEG resmine çevirir ve "data:image/jpeg;base64,..." adresini döner
 * (<img src> olarak gösterilebilir, indirilebilir).
 * `html`, buildSignatureForJpeg ile üretilmiş olmalı.
 * Görseller Kokpit'le aynı adresten geldiği için resme sorunsuz çizilir.
 */
export async function renderSignatureJpeg(html: string): Promise<string> {
  const { toJpeg } = await import("html-to-image");

  // Resim çizilirken imzanın geçici kopyası ekranın çok dışında durur;
  // sayfa düzeni ne olursa olsun kullanıcıya hiç görünmez.
  const offscreen = document.createElement("div");
  offscreen.setAttribute("aria-hidden", "true");
  offscreen.style.position = "fixed";
  offscreen.style.left = "-100000px";
  offscreen.style.top = "0";
  offscreen.style.width = `${SIGNATURE_JPEG_WIDTH}px`;
  offscreen.style.pointerEvents = "none";

  // Resme çevrilen kutu: konum bilgisi yok, resim kendi içinde çizilir
  const holder = document.createElement("div");
  holder.style.width = `${SIGNATURE_JPEG_WIDTH}px`;
  holder.style.padding = `${JPEG_PADDING}px`;
  holder.style.boxSizing = "border-box";
  holder.style.background = "#ffffff";
  holder.innerHTML = html;
  offscreen.appendChild(holder);
  document.body.appendChild(offscreen);

  try {
    // Bütün görseller yüklenmeden resim çekilmesin
    await Promise.all(
      Array.from(holder.querySelectorAll("img")).map((im) =>
        im.complete && im.naturalWidth > 0
          ? Promise.resolve()
          : new Promise<void>((resolve, reject) => {
              im.onload = () => resolve();
              im.onerror = () => reject(new Error(`Görsel yüklenemedi: ${im.src}`));
            }),
      ),
    );

    return await toJpeg(holder, {
      quality: 1, // en yüksek kalite: küçük yazılarda JPEG lekesi azalır
      pixelRatio: 1,
      backgroundColor: "#ffffff",
      width: SIGNATURE_JPEG_WIDTH,
      height: holder.offsetHeight,
    });
  } finally {
    offscreen.remove();
  }
}

/** "Tuba Bulan" -> "TUBA-BULAN.jpg" */
export function signatureJpegFileName(personName: string): string {
  const safe = personName
    .trim()
    .toLocaleUpperCase("tr-TR")
    .replace(/İ/g, "I").replace(/Ğ/g, "G").replace(/Ü/g, "U")
    .replace(/Ş/g, "S").replace(/Ö/g, "O").replace(/Ç/g, "C")
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${safe || "IMZA"}.jpg`;
}

/** Hazır bir resim adresini (data: ya da normal) dosya olarak indirir. */
export function downloadDataUrl(dataUrl: string, fileName: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** İmzayı "TUBA-BULAN.jpg" gibi bir JPEG olarak indirir. */
export async function downloadSignatureJpeg(html: string, personName: string): Promise<void> {
  downloadDataUrl(await renderSignatureJpeg(html), signatureJpegFileName(personName));
}

/** Düz metin kopyalama (http'de de çalışır). */
export async function copyPlainText(text: string): Promise<void> {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "-10000px";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } finally {
    area.remove();
  }
  if (ok) return;
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    return;
  }
  throw new Error("Tarayıcı kopyalamaya izin vermedi.");
}
