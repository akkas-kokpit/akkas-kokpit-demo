import { createHash } from "node:crypto";

import { DISCLOSURE, type DisclosureText } from "./disclosure.js";

/**
 * Koqpit şablon aydınlatma metni. Kendi metni olmayan firmalar Akkaş'ın metnini
 * görür; yalnız firmaya özel yerler (platform adı, veri sorumlusu, adres,
 * başvuru e-postası) o firmanın bilgileriyle değiştirilir.
 * Firma bilgileri: Tenant.legalName / legalAddress / kvkkEmail (npm run tenant -- set-kvkk).
 *
 * Akkaş metni (content/disclosure.ts) değişirse aşağıdaki parçalar da
 * güncellenmeli; bulunamazsa sunucu açılırken hata verir (yanlış metin gösterilmesin).
 */

export type DisclosureFirmInfo = {
    /** Koqpit'teki firma adı, ör. "Loris" */
    firmName: string;
    /** Veri sorumlusunun tam unvanı */
    legalName: string;
    legalAddress: string;
    kvkkEmail: string;
};

/** Akkaş metninde firmaya özel olan parçalar */
const AKKAS_CONTROLLER =
    "ERKAN AKKAŞ DANIŞMANLIK EĞİTİM SAN.VE TİC.LTD.ŞTİ. - AKKAŞ ORTAK SAĞLIK GÜVENLİK BİRİMİ LTD.ŞTİ. - AKKAŞ TEKNOLOJİ A.Ş. - AKER PATENT ERKAN AKKAŞ - CEN BİLGİ TEKNOLOJİLERİ MERKEZİ LİMİTED ŞİRKETİ - NURALAİ YAZILIM VERİ VE BİLİŞİM TEKNOLOJİLERİ LTD.ŞTİ.";

const PARTS = {
    platform: "Akkaş Kokpit adlı platform",
    applyTo: `Madde 5'e göre ${AKKAS_CONTROLLER}'ye`,
    controller: `**Veri Sorumlusu:** ${AKKAS_CONTROLLER}`,
    address: "**Adres:** Hasanpaşa Mah. Uzunçayır Cad. No:51 Akkaş Plaza Kadıköy/İstanbul",
    email: "**Mail:** info@akkasgroup.com",
} as const;

for (const [name, part] of Object.entries(PARTS)) {
    if (!DISCLOSURE.body.includes(part)) {
        throw new Error(`Aydınlatma şablonu: Akkaş metninde "${name}" parçası bulunamadı (content/disclosure-template.ts).`);
    }
}

/** Metindeki her geçişi değiştirir ($ gibi özel karakterler yorumlanmaz) */
function replaceAll(text: string, search: string, value: string): string {
    return text.split(search).join(value);
}

/** Firmanın bilgileriyle doldurulmuş şablon metin */
export function buildTemplateDisclosure(info: DisclosureFirmInfo): DisclosureText {
    let body = DISCLOSURE.body;
    body = replaceAll(body, PARTS.platform, `${info.firmName} Koqpit adlı platform`);
    body = replaceAll(body, PARTS.applyTo, `Madde 5'e göre veri sorumlusu ${info.legalName} unvanlı şirkete`);
    body = replaceAll(body, PARTS.controller, `**Veri Sorumlusu:** ${info.legalName}`);
    body = replaceAll(body, PARTS.address, `**Adres:** ${info.legalAddress}`);
    body = replaceAll(body, PARTS.email, `**Mail:** ${info.kvkkEmail}`);

    // Firma bilgisi değişirse sürüm de değişir: çalışanlar yeni metni yeniden okur
    const infoHash = createHash("sha256")
        .update([info.firmName, info.legalName, info.legalAddress, info.kvkkEmail].join("\n"))
        .digest("hex")
        .slice(0, 8);

    return {
        version: `sablon-${DISCLOSURE.version}-${infoHash}`,
        title: DISCLOSURE.title,
        draft: false,
        body,
    };
}