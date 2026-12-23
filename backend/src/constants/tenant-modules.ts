import { PERMISSIONS, type Permission } from "./permissions.js";

/**
 * Çok firmalı yapı: firmalara satılan modüller ve içerdikleri yetkiler.
 *
 * Kişinin yetkileri hesaplandıktan sonra, firmasında açık olmayan
 * modüllerin yetkileri düşürülür (rolünde olsa bile geçmez).
 *
 * permissions.ts'teki HER yetki ya CORE_PERMISSIONS'ta ya da tam olarak
 * bir modülde olmalı. Yeni bir sayfa/yetki eklenince buraya da eklenir.
 *
 * Modül kodları veritabanında (TenantModule.moduleCode) saklanır;
 * bir kod değiştirilirse veritabanındaki satırlar da güncellenmeli.
 */

/** Her firmada açık olan, modüle bağlı olmayan yetkiler */
export const CORE_PERMISSIONS = [
    "home:view",
    // Hesap Yönetimi: firmanın admini kendi çalışanlarına yetki verebilmeli
    "permissions:manage",
    "disclosure:view",
] as const satisfies readonly Permission[];

type TenantModuleDefinition = {
    /** Veritabanında saklanan kod (küçük harf, tire) */
    code: string;
    /** Ekranda görünen ad */
    name: string;
    permissions: readonly Permission[];
    /**
     * Satılmayan modül: Koqpit'in kendi Firma yönetimi ve yalnız Akkaş'a özel
     * Satış ve Teklifler, Teşvik Check-Up, Tahsilat ve Akkaş İSG. Firma formunda seçenek olarak çıkmaz; ekrandan açılıp kapanmaz.
     */
    internal?: boolean;
};

export const TENANT_MODULES = [
    {
        code: "kisiler",
        name: "Kişiler",
        permissions: [
            "people:view",
            "people:manage",
            "people:profile:view",
            "people:profile:edit",
            "people:profile:sensitive",
            "people:profile:logs",
            "people:password:reset",
            "my-teams:view",
        ],
    },
    {
        code: "izin",
        name: "İzinler",
        permissions: [
            "leaves:view",
            "leave-requests:view",
            "leaves:approve",
            "leaves:final-approve",
        ],
    },
    {
        code: "kis",
        name: "KİS",
        permissions: ["chat:use", "chat:create-group", "chat:broadcast"],
    },
    {
        code: "demirbas",
        name: "Demirbaş Yönetimi",
        permissions: ["my-assets:view", "assets:view", "assets:edit"],
    },
    {
        code: "yazilim-talepleri",
        name: "Yazılım Talepleri",
        permissions: ["requests:view", "requests:manage"],
    },
    {
        code: "resepsiyon",
        name: "Resepsiyon Hizmetleri",
        permissions: [
            "visitors:manage",
            "my-visitors:view",
            "visitors:settings",
            "calls:manage",
            "my-calls:view",
            "shipments:manage",
            "my-shipments:view",
            "shipments:settings",
        ],
    },
    {
        code: "bilgi-merkezi",
        name: "Bilgi Merkezi",
        permissions: ["trainings:view", "trainings:manage"],
    },
    {
        code: "mail-imza",
        name: "Mail İmzası",
        permissions: ["my-signature:view", "signatures:view-all", "signatures:edit"],
    },
    {
        code: "csys",
        name: "ÇSYS",
        permissions: [
            "pdks:manage",
            "pdks:admin",
            "pdks:late-alerts",
            "pdks:view-all",
            // QR Lokasyonları menüde Hesap Yönetimi altında ama ÇSYS'nin parçası
            "pdks:locations",
        ],
    },
    {
        code: "arac",
        name: "Araç Yönetimi",
        permissions: [
            "vehicles:manage",
            "vehicle-records:view",
            "vehicle-records:manage",
            "assignments:manage",
            "vehicle-requests:manage",
            "my-vehicle-requests:view",
            "daily-overview:view",
            "reports:view",
            "my-entries:manage",
        ],
    },
    {
        code: "gunluk-rapor",
        name: "Günlük Raporlar",
        permissions: [
            "my-report:write",
            "work-reports:view",
            "report-calendar:view",
            "report-calendar:view-all",
        ],
    },
    {
        code: "checkup",
        name: "Teşvik Check-Up",
        permissions: [
            "checkup:manage",
            "checkup:report",
            "checkup:delete",
            "checkup:report-upload",
            "checkup:approve",
            "checkup:report-export",
        ],
        // Yalnız Akkaş (karar 23.12): satılmaz. Rapor (Word/PDF) Akkaş'a göre
        // hazırlanıyor; veri firmaya ayrılı kalır (ziyaret/checkup kişi üzerinden).
        internal: true,
    },
    {
        code: "satis",
        name: "Satış ve Teklifler",
        permissions: [
            "sales-visits:write",
            "sales-visits:view-all",
            "offers:create",
            "offers:view-all",
            "offers:manage-areas",
            "offers:deactivate",
            "companies:suggest",
        ],
        // Yalnız Akkaş (karar 22.12): satılmaz. Veri yine firmaya ayrılı
        // (OfferArea, Offer tenantId; ziyaretler kişi üzerinden).
        internal: true,
    },
    {
        // Yalnız Akkaş (karar 18.12): başka firmaya açılmaz, firma formunda seçenek değil.
        // Firmaya ayrılmadığı için açılırsa Akkaş'ın verisi görünür.
        code: "tahsilat",
        name: "Tahsilat Yönetimi",
        internal: true,
        permissions: [
            "receivables:view",
            "receivables:view-all",
            "receivables:send",
            "receivables:manage",
            "receivables:import",
            "companies:import",
        ],
    },
    {
        code: "kpi",
        name: "KPI ve Performans",
        permissions: [
            "my-performance:view",
            "kpi:view",
            "kpi:view-all",
            "kpi:manage",
            "kpi:verify",
            "kpi:finalize",
            "kpi:adjust",
            "kpi:lock",
            "kpi:export",
        ],
    },
    {
        code: "proje",
        name: "Proje Yönetimi",
        permissions: ["projects:view", "projects:create", "projects:report", "projects:admin"],
    },
    {
        code: "gorev",
        name: "Görev Yönetimi",
        permissions: ["tasks:view", "task-reports:view", "task-reports:team", "tasks:manage-all"],
    },
    {
        code: "isg",
        name: "Akkaş İSG",
        permissions: ["isg:view-all", "isg-firms:manage", "isg-calendar:manage"],
        // Yalnız Akkaş (karar 21.12): Akkaş OSGB uzmanlarının plan takibi, firmaları
        // ve ziyaret takvimi. Satılmaz; firma formunda seçenek değil. Veri yine de
        // firmaya ayrılı (IsgFirm.tenantId). Müşteriye satılan "İSG Takip" ayrı modül.
        internal: true,
    },
    {
        code: "isg-takip",
        name: "İSG Takip",
        // Eğitim, makine, bakım ve kalibrasyon kayıtları (OSGB takviminden ayrı)
        permissions: ["isg-tracking:view", "isg-tracking:manage"],
    },
    {
        code: "bordro",
        name: "Bordro",
        // Ücret kartı, puantaj, ek ödeme/kesinti, bordro, banka listesi, icra,
        // E-Bildirge, rapor sorgulama ve bordro hesaplama
        permissions: ["payroll:view", "payroll:manage"],
    },
    {
        code: "platform",
        name: "Koqpit Firma Yönetimi",
        permissions: ["tenants:manage"],
        internal: true,
    },
] as const satisfies readonly TenantModuleDefinition[];

export type TenantModuleCode = (typeof TENANT_MODULES)[number]["code"];

export const TENANT_MODULE_CODES: readonly TenantModuleCode[] =
    TENANT_MODULES.map((module) => module.code);

export function isTenantModuleCode(value: string): value is TenantModuleCode {
    return (TENANT_MODULE_CODES as readonly string[]).includes(value);
}

/** Firmalara satılan modüller (Koqpit'in kendi modülü hariç): firma formundaki seçenekler */
export const SELLABLE_TENANT_MODULES = TENANT_MODULES.filter(
    (module) => !("internal" in module && module.internal),
);

/** Satılmayan modüller (Koqpit Firma Yönetimi, Tahsilat, Akkaş İSG): yalnız Akkaş'ta açık */
export const INTERNAL_TENANT_MODULES = TENANT_MODULES.filter(
    (module) => "internal" in module && module.internal,
);

export const SELLABLE_TENANT_MODULE_CODES: readonly TenantModuleCode[] =
    SELLABLE_TENANT_MODULES.map((module) => module.code);

export function isSellableTenantModuleCode(value: string): value is TenantModuleCode {
    return (SELLABLE_TENANT_MODULE_CODES as readonly string[]).includes(value);
}

/** Açık modül kodlarına göre izin verilen yetkiler: çekirdek + açık modüller */
export function permissionsAllowedByModules(
    moduleCodes: readonly string[],
): Set<Permission> {
    const allowed = new Set<Permission>(CORE_PERMISSIONS);
    for (const module of TENANT_MODULES) {
        if (!moduleCodes.includes(module.code)) continue;
        for (const permission of module.permissions) allowed.add(permission);
    }
    return allowed;
}

/**
 * Kontrol: her yetki tam bir yerde mi (çekirdek ya da tek modül)?
 * Sorun yoksa boş liste döner.
 */
export function findTenantModuleProblems(): string[] {
    const problems: string[] = [];
    const owners = new Map<string, string[]>();
    const note = (permission: string, owner: string) => {
        owners.set(permission, [...(owners.get(permission) ?? []), owner]);
    };

    for (const permission of CORE_PERMISSIONS) note(permission, "çekirdek");
    for (const module of TENANT_MODULES) {
        for (const permission of module.permissions) note(permission, module.code);
    }

    for (const permission of PERMISSIONS) {
        const list = owners.get(permission) ?? [];
        if (list.length === 0) {
            problems.push(`Hiçbir modüle bağlı değil: ${permission}`);
        } else if (list.length > 1) {
            problems.push(`Birden fazla yerde: ${permission} (${list.join(", ")})`);
        }
    }

    return problems;
}