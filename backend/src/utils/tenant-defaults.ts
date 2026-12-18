import { prisma } from "../config/env.js";

/**
 * Yeni firmanın başlangıç listeleri: firma ilk günden kullanabilsin diye
 * yaygın seçenekler hazır gelir. Firma istemediğini ilgili ayar ekranından
 * pasife alır, eksik olanı ekler. Firmaya özel bilgiler (lokasyonlar,
 * toplantı odaları, unvanlar, grup şirketleri) eklenmez; onları firma girer.
 *
 * Yalnız listede hiç olmayan adlar eklenir: firmanın pasife aldığı ya da
 * adını değiştirmediği seçeneklere dokunulmaz.
 */

const VISIT_PURPOSES = ["Toplantı", "Müşteri görüşmesi", "Mülakat", "Servis / teknik", "Teslimat", "Diğer"];

const SHIPMENT_CARRIERS: { name: string; trackingUrl: string | null }[] = [
    { name: "Yurtiçi Kargo", trackingUrl: "https://www.yurticikargo.com/" },
    { name: "Aras Kargo", trackingUrl: "https://www.araskargo.com.tr/" },
    { name: "DHL eCommerce (MNG)", trackingUrl: "https://www.dhlecommerce.com.tr/gonderitakip" },
    { name: "PTT Kargo", trackingUrl: "https://www.ptt.gov.tr/" },
    { name: "Sürat Kargo", trackingUrl: "https://suratkargo.com.tr/KargoTakip/" },
    { name: "UPS", trackingUrl: "https://www.ups.com/track?tracknum={takipNo}" },
    { name: "DHL Express", trackingUrl: "https://www.dhl.com/tr-tr/home/tracking.html?tracking-id={takipNo}" },
    { name: "Moto kurye", trackingUrl: null },
    { name: "Elden teslim", trackingUrl: null },
    { name: "Trendyol Express", trackingUrl: "https://trendyolexpress.com/" },
];

const PACKAGE_TYPES: { name: string; isOfficial: boolean }[] = [
    { name: "Zarf", isOfficial: false },
    { name: "Koli", isOfficial: false },
    { name: "Evrak", isOfficial: false },
    { name: "Tebligat / resmi evrak", isOfficial: true },
    { name: "Diğer", isOfficial: false },
];

const ASSET_CATEGORIES = [
    "Masaüstü bilgisayar",
    "Dizüstü bilgisayar",
    "Tablet",
    "Monitör",
    "Projeksiyon",
    "Cep telefonu",
    "Masa telefonu",
    "USB disk",
    "Kulaklık",
];

export type DefaultListCounts = {
    visitPurposes: number;
    shipmentCarriers: number;
    packageTypes: number;
    assetCategories: number;
};

/** Firmaya başlangıç listelerini ekler; eklenen kayıt sayılarını döner */
export async function createDefaultLists(tenantId: number): Promise<DefaultListCounts> {
    const [visitPurposes, shipmentCarriers, packageTypes, assetCategories] = await prisma.$transaction([
        prisma.visitPurpose.createMany({
            data: VISIT_PURPOSES.map((name, sortOrder) => ({ tenantId, name, sortOrder })),
            skipDuplicates: true,
        }),
        prisma.shipmentCarrier.createMany({
            data: SHIPMENT_CARRIERS.map((carrier, sortOrder) => ({ tenantId, ...carrier, sortOrder })),
            skipDuplicates: true,
        }),
        prisma.shipmentPackageType.createMany({
            data: PACKAGE_TYPES.map((type, sortOrder) => ({ tenantId, ...type, sortOrder })),
            skipDuplicates: true,
        }),
        prisma.assetCategory.createMany({
            data: ASSET_CATEGORIES.map((name) => ({ tenantId, name })),
            skipDuplicates: true,
        }),
    ]);

    return {
        visitPurposes: visitPurposes.count,
        shipmentCarriers: shipmentCarriers.count,
        packageTypes: packageTypes.count,
        assetCategories: assetCategories.count,
    };
}