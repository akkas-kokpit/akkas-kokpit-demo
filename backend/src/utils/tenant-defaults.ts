import { prisma } from "../config/env.js";
import type { Prisma } from "../generated/prisma/client.js";
import { loadPayrollParameters } from "../services/payroll/payroll-parameters.service.js";
import { runWithoutTenant } from "./tenant-context.js";
import { TEMPLATE_TENANT_ID } from "./tenant-roles.js";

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

/** Bordro ek ödeme / kesinti fiş türleri (DİA kodlarıyla); firma ekrandan değiştirir */
const PAYROLL_ADJUSTMENT_TYPES: { category: string; code: string; name: string; isNet: boolean }[] = [
    { category: "EARNING", code: "01", name: "Prim", isNet: false },
    { category: "EARNING", code: "02", name: "İkramiye", isNet: false },
    { category: "EARNING", code: "03", name: "Satış Primi", isNet: false },
    { category: "EARNING", code: "04", name: "Fazla Mesai Farkı", isNet: false },
    { category: "EARNING", code: "05", name: "Kasa Tazminatı", isNet: false },
    { category: "EARNING", code: "06", name: "Bayram Harçlığı", isNet: true },
    { category: "DEDUCTION", code: "51", name: "Avans", isNet: true },
    { category: "DEDUCTION", code: "52", name: "İcra", isNet: true },
    { category: "DEDUCTION", code: "53", name: "Nafaka", isNet: true },
    { category: "DEDUCTION", code: "54", name: "Sendika Aidatı", isNet: true },
    { category: "DEDUCTION", code: "55", name: "Özel Sağlık Sigortası", isNet: true },
    { category: "DEDUCTION", code: "56", name: "Ücretsiz İzin Kesintisi", isNet: false },
    { category: "AID", code: "71", name: "Yemek Yardımı", isNet: true },
    { category: "AID", code: "72", name: "Yol Yardımı", isNet: true },
    { category: "AID", code: "73", name: "Çocuk Yardımı", isNet: true },
    { category: "AID", code: "74", name: "Aile Yardımı", isNet: true },
];

/** İSG Takip eğitim türleri; süre (ay) boşsa süresiz */
const ISG_TRAINING_TYPES: { name: string; validityMonths: number | null }[] = [
    { name: "Temel İSG Eğitimi", validityMonths: 12 },
    { name: "İlk Yardım Eğitimi", validityMonths: 36 },
    { name: "Yangın ve Acil Durum Eğitimi", validityMonths: 12 },
    { name: "Yüksekte Çalışma Eğitimi", validityMonths: 12 },
    { name: "Kapalı Alanda Çalışma Eğitimi", validityMonths: 12 },
    { name: "Forklift Operatörlüğü", validityMonths: null },
    { name: "İş Ekipmanları Kullanım Eğitimi", validityMonths: null },
    { name: "Kişisel Koruyucu Donanım Eğitimi", validityMonths: null },
];

export type DefaultListCounts = {
    visitPurposes: number;
    shipmentCarriers: number;
    packageTypes: number;
    assetCategories: number;
    payrollAdjustmentTypes: number;
    isgTrainingTypes: number;
    payrollParameterSets: number;
};

/**
 * Bordro yasal parametreleri (asgari ücret, vergi dilimleri, SGK oranları...): Akkaş'taki
 * (1 numaralı firma) GENEL tanımlar kopyalanır. Firmaya, şubeye ya da departmana özel
 * tanımlar kopyalanmaz. Firmada o yıl için tanım varsa o yıl atlanır.
 */
async function copyPayrollParameters(tenantId: number): Promise<number> {
    if (tenantId === TEMPLATE_TENANT_ID) return 0;
    return runWithoutTenant(async () => {
        const [template, existing] = await Promise.all([
            prisma.payrollParameterSet.findMany({
                where: { tenantId: TEMPLATE_TENANT_ID, companyId: null, workplaceId: null, department: null },
            }),
            prisma.payrollParameterSet.findMany({ where: { tenantId }, select: { year: true } }),
        ]);
        const taken = new Set(existing.map((row) => row.year));
        const rows = template.filter((row) => !taken.has(row.year));
        if (rows.length === 0) return 0;
        const json = (value: Prisma.JsonValue) => value as Prisma.InputJsonValue;
        const { count } = await prisma.payrollParameterSet.createMany({
            data: rows.map((row) => ({
                tenantId,
                year: row.year,
                description: row.description,
                isActive: row.isActive,
                values: json(row.values),
                incomeTax: json(row.incomeTax),
                insurance: json(row.insurance),
                notice: json(row.notice),
                allowances: json(row.allowances),
                social: json(row.social),
            })),
        });
        await loadPayrollParameters();
        return count;
    });
}

/** Firmaya başlangıç listelerini ekler; eklenen kayıt sayılarını döner */
export async function createDefaultLists(tenantId: number): Promise<DefaultListCounts> {
    const [visitPurposes, shipmentCarriers, packageTypes, assetCategories, payrollAdjustmentTypes, isgTrainingTypes] =
        await prisma.$transaction([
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
        prisma.payrollAdjustmentType.createMany({
            data: PAYROLL_ADJUSTMENT_TYPES.map((type) => ({ tenantId, ...type })),
            skipDuplicates: true,
        }),
        prisma.isgTrainingType.createMany({
            data: ISG_TRAINING_TYPES.map((type, index) => ({ tenantId, ...type, sortOrder: index + 1 })),
            skipDuplicates: true,
        }),
    ]);

    const payrollParameterSets = await copyPayrollParameters(tenantId);

    return {
        visitPurposes: visitPurposes.count,
        shipmentCarriers: shipmentCarriers.count,
        packageTypes: packageTypes.count,
        assetCategories: assetCategories.count,
        payrollAdjustmentTypes: payrollAdjustmentTypes.count,
        isgTrainingTypes: isgTrainingTypes.count,
        payrollParameterSets,
    };
}