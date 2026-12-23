import { Prisma } from "../generated/prisma/client.js";
import { currentTenantId } from "../utils/tenant-context.js";

/**
 * Çok firmalı yapı: firmaya ait tablolar.
 *
 * Bu listedeki tablolara yapılan HER sorguya, istekte firma bağlamı varsa
 * (bkz. utils/tenant-context.ts) "tenantId = kişinin firması" koşulu
 * otomatik eklenir; yeni kayıtlara da tenantId otomatik yazılır.
 * Bir tabloyu firmaya ayırmak için: tabloya tenantId sütunu eklenir ve adı
 * buraya yazılır.
 */
export const TENANT_SCOPED_MODELS: ReadonlySet<string> = new Set<string>([
    "User",
    "Role",
    "Team",
    "PdksLocation",
    "Asset",
    "AssetCategory",
    "VisitLocation",
    "VisitPurpose",
    "ShipmentCarrier",
    "ShipmentPackageType",
    "ShipmentSettings",
    "GroupCompany",
    "JobTitle",
    "TrainingTopic",
    "Announcement",
    "Customer",
    "CustomerImport",
    "Vehicle",
    "OfferArea",
    "Offer",
    "KpiPeriod",
    "PerformanceCompetency",
    "PerformanceSetting",
    "Project",
    "IsgFirm",
    "PayrollPeriod",
    "PayrollAdjustmentType",
    "PayrollSgkDocument",
    "PayrollEmployerContact",
    "IsgTrainingType",
    "IsgMachine",
    "SwitchboardDailyReport",
    "PayrollSgkWorkplace",
    "PayrollSickReportFileLog",
    "PayrollAccountingAccount",
    "PayrollWorkplace",
    "PayrollParameterSet",
    "SignatureSettings",
    "TenantMailSettings",
    "TenantDisclosure",
]);
/**
 * Kendi tenantId sütunu olmayan, firması bağlı olduğu kişiden ya da üst
 * kayıttan anlaşılan tablolar. Bu tablolara yapılan sorgulara "bağlı kayıt bu
 * firmada" koşulu eklenir (ör. mesai kaydı → kişinin firması).
 * Yeni kayıtlarda bir şey eklenmez: bağlanan kişi zaten firmaya göre süzülerek
 * seçilir.
 */
export const TENANT_RELATION_SCOPES: Readonly<
    Record<string, (tenantId: number) => Record<string, unknown>>
> = {
    // ÇSYS: mesai kayıtları kişiye bağlı
    PdksWorkSession: (tenantId) => ({ user: { tenantId } }),
    PdksEvent: (tenantId) => ({ session: { user: { tenantId } } }),
    PdksOvertimeRequest: (tenantId) => ({ user: { tenantId } }),
    PdksShiftHistory: (tenantId) => ({ user: { tenantId } }),
    PdksLateAlert: (tenantId) => ({ recipient: { tenantId } }),
    PdksLateNotice: (tenantId) => ({ user: { tenantId } }),
    PdksWorkSchedule: (tenantId) => ({ user: { tenantId } }),

    // İzin: izin kişiye, izin belgesi izne bağlı
    UserLeave: (tenantId) => ({ user: { tenantId } }),
    LeaveAttachment: (tenantId) => ({ leave: { user: { tenantId } } }),

    // KİS: sohbet, kuranın firmasına; mesaj ve ekleri sohbete bağlı
    ChatConversation: (tenantId) => ({ createdBy: { tenantId } }),
    ChatMember: (tenantId) => ({ user: { tenantId } }),
    ChatMessage: (tenantId) => ({ conversation: { createdBy: { tenantId } } }),
    ChatReaction: (tenantId) => ({ user: { tenantId } }),
    ChatHiddenMessage: (tenantId) => ({ user: { tenantId } }),
    ChatAttachment: (tenantId) => ({ message: { conversation: { createdBy: { tenantId } } } }),

    // Demirbaş: cihaz hareketleri cihaza bağlı
    AssetEvent: (tenantId) => ({ asset: { tenantId } }),

    // Yazılım Talepleri: talep, açan kişinin firmasına; diğerleri talebe bağlı
    Request: (tenantId) => ({ requester: { tenantId } }),
    RequestComment: (tenantId) => ({ request: { requester: { tenantId } } }),
    RequestAttachment: (tenantId) => ({ request: { requester: { tenantId } } }),
    RequestFollower: (tenantId) => ({ request: { requester: { tenantId } } }),
    RequestRead: (tenantId) => ({ request: { requester: { tenantId } } }),
    RequestEvent: (tenantId) => ({ request: { requester: { tenantId } } }),

    // Resepsiyon: oda lokasyona; ziyaret, kargo ve santral kaydı kaydedenin firmasına bağlı
    MeetingRoom: (tenantId) => ({ location: { tenantId } }),
    Visit: (tenantId) => ({ createdBy: { tenantId } }),
    Shipment: (tenantId) => ({ createdBy: { tenantId } }),
    SwitchboardCall: (tenantId) => ({ createdBy: { tenantId } }),

    // Kişiler: kişi kartı ve ona bağlı bilgiler kişinin firmasına bağlı
    PersonnelProfile: (tenantId) => ({ user: { tenantId } }),
    Dependent: (tenantId) => ({ profile: { user: { tenantId } } }),
    EmergencyContact: (tenantId) => ({ profile: { user: { tenantId } } }),
    PersonnelDocument: (tenantId) => ({ profile: { user: { tenantId } } }),
    PersonnelGmailAccount: (tenantId) => ({ profile: { user: { tenantId } } }),
    SensitiveAccessLog: (tenantId) => ({ target: { tenantId } }),

    // Bilgi Merkezi ve Duyurular: okuma işaretleri ve ekler
    TrainingView: (tenantId) => ({ topic: { tenantId } }),
    AnnouncementRead: (tenantId) => ({ announcement: { tenantId } }),
    AnnouncementAttachment: (tenantId) => ({ announcement: { tenantId } }),

    // Cari: firma kişileri bağlı olduğu cariye bağlı
    CustomerContact: (tenantId) => ({ customer: { tenantId } }),
    CustomerCode: (tenantId) => ({ customer: { tenantId } }),

    // Görev Yönetimi: görev, açan kişinin firmasına; yorum, ek, hareket ve okuma göreve bağlı
    WorkTask: (tenantId) => ({ createdBy: { tenantId } }),
    WorkTaskAttachment: (tenantId) => ({ task: { createdBy: { tenantId } } }),
    WorkTaskComment: (tenantId) => ({ task: { createdBy: { tenantId } } }),
    WorkTaskEvent: (tenantId) => ({ task: { createdBy: { tenantId } } }),
    WorkTaskView: (tenantId) => ({ task: { createdBy: { tenantId } } }),
    // İSG: firma listesi IsgFirm.tenantId; takvim, not ve planlar uzmana bağlı
    IsgFirmMatch: (tenantId) => ({ privateFirm: { tenantId } }),
    IsgCalendarEntry: (tenantId) => ({ expert: { tenantId } }),
    IsgDayNote: (tenantId) => ({ expert: { tenantId } }),
    IsgMonthPlan: (tenantId) => ({ expert: { tenantId } }),
    IsgPlanSeen: (tenantId) => ({ user: { tenantId } }),
    IsgCheckNote: (tenantId) => ({ expert: { tenantId } }),
    // Bordro: dönem ve fiş türleri firmada; kişiye bağlı kartlar ve hareketler kişi üzerinden,
    // banka listesi döneme, icra kesintisi icra dosyasına bağlı
    PayrollWageCard: (tenantId) => ({ user: { tenantId } }),
    PayrollPersonnelCard: (tenantId) => ({ user: { tenantId } }),
    PayrollTimesheet: (tenantId) => ({ user: { tenantId } }),
    PayrollAdjustment: (tenantId) => ({ user: { tenantId } }),
    PayrollSlip: (tenantId) => ({ user: { tenantId } }),
    PayrollRecurringAdjustment: (tenantId) => ({ user: { tenantId } }),
    PayrollBankExport: (tenantId) => ({ period: { tenantId } }),
    PayrollGarnishment: (tenantId) => ({ user: { tenantId } }),
    PayrollGarnishmentDeduction: (tenantId) => ({ garnishment: { user: { tenantId } } }),
    PayrollSickReport: (tenantId) => ({ user: { tenantId } }),
    // İSG Takip: eğitim kaydı kişiye; bakım ve kalibrasyon makineye bağlı
    IsgTrainingRecord: (tenantId) => ({ user: { tenantId } }),
    IsgMaintenance: (tenantId) => ({ machine: { tenantId } }),
    IsgCalibration: (tenantId) => ({ machine: { tenantId } }),
    // Bordro (Akkaş eşitleme 5): SGK kişi bilgisi ve kıdem/ihbar kişiye, rapor dosyası rapora bağlı
    PayrollSgkPerson: (tenantId) => ({ user: { tenantId } }),
    PayrollSeverancePayment: (tenantId) => ({ user: { tenantId } }),
    PayrollSickReportFile: (tenantId) => ({ report: { user: { tenantId } } }),

    // Proje yönetimi: üye, ekip, etiket ve görev projeye; görevin alt kayıtları göreve bağlı
    ProjectMember: (tenantId) => ({ project: { tenantId } }),
    ProjectTeam: (tenantId) => ({ project: { tenantId } }),
    ProjectLabel: (tenantId) => ({ project: { tenantId } }),
    Task: (tenantId) => ({ project: { tenantId } }),
    TaskLabel: (tenantId) => ({ task: { project: { tenantId } } }),
    TaskComment: (tenantId) => ({ task: { project: { tenantId } } }),
    TaskAttachment: (tenantId) => ({ task: { project: { tenantId } } }),
    TaskEvent: (tenantId) => ({ task: { project: { tenantId } } }),
    TaskView: (tenantId) => ({ task: { project: { tenantId } } }),

    // Araçlar: araca bağlı kayıtlar araç üzerinden, kişiye bağlı olanlar kişi üzerinden
    VehicleAssignment: (tenantId) => ({ vehicle: { tenantId } }),
    VehicleAssignmentPassenger: (tenantId) => ({ assignment: { vehicle: { tenantId } } }),
    AssignmentDayPassenger: (tenantId) => ({ assignment: { vehicle: { tenantId } } }),
    VehicleAssignmentTeam: (tenantId) => ({ assignment: { vehicle: { tenantId } } }),
    AssignmentEvent: (tenantId) => ({ assignment: { vehicle: { tenantId } } }),
    DailyVehicleManagerNote: (tenantId) => ({ assignment: { vehicle: { tenantId } } }),
    DailyVehicleManagerNoteHistory: (tenantId) => ({ assignment: { vehicle: { tenantId } } }),
    VehicleRequest: (tenantId) => ({ requester: { tenantId } }),
    VehiclePolicy: (tenantId) => ({ vehicle: { tenantId } }),
    VehicleTax: (tenantId) => ({ vehicle: { tenantId } }),
    VehicleMaintenance: (tenantId) => ({ vehicle: { tenantId } }),
    VehicleInspection: (tenantId) => ({ vehicle: { tenantId } }),
    VehicleTollTag: (tenantId) => ({ vehicle: { tenantId } }),
    VehicleFuelProfile: (tenantId) => ({ vehicle: { tenantId } }),
    VehicleTireProfile: (tenantId) => ({ vehicle: { tenantId } }),
    VehicleTireChange: (tenantId) => ({ profile: { vehicle: { tenantId } } }),
    VehicleServiceHold: (tenantId) => ({ vehicle: { tenantId } }),
    DailyEntry: (tenantId) => ({ user: { tenantId } }),
    DailyEntryReminder: (tenantId) => ({ user: { tenantId } }),

    // Satış ziyaretleri: ziyaret satışçıya, ekleri ziyarete bağlı
    SalesVisit: (tenantId) => ({ rep: { tenantId } }),
    SalesVisitAttachment: (tenantId) => ({ visit: { rep: { tenantId } } }),
    SalesVisitDay: (tenantId) => ({ user: { tenantId } }),
    SalesVisitReminder: (tenantId) => ({ user: { tenantId } }),

    // Check-Up: form, açan kişinin firmasına; rapor dosyaları forma bağlı
    Checkup: (tenantId) => ({ createdBy: { tenantId } }),
    CheckupReportFile: (tenantId) => ({ checkup: { createdBy: { tenantId } } }),
    CheckupReportApproval: (tenantId) => ({ checkup: { createdBy: { tenantId } } }),

    // Teklifler: tür alana, şablon türe, sözleşme ve hareketler teklife bağlı
    OfferType: (tenantId) => ({ area: { tenantId } }),
    OfferTemplate: (tenantId) => ({ type: { area: { tenantId } } }),
    OfferContract: (tenantId) => ({ offer: { tenantId } }),
    OfferEvent: (tenantId) => ({ offer: { tenantId } }),

    // Günlük rapor: rapor yazana; ekler, okumalar, alıcılar ve yorumlar rapora bağlı
    DailyReport: (tenantId) => ({ user: { tenantId } }),
    ReportAttachment: (tenantId) => ({ report: { user: { tenantId } } }),
    ReportRead: (tenantId) => ({ report: { user: { tenantId } } }),
    ReportRecipient: (tenantId) => ({ report: { user: { tenantId } } }),
    ReportComment: (tenantId) => ({ report: { user: { tenantId } } }),
    ReportCommentSeen: (tenantId) => ({ report: { user: { tenantId } } }),
    ExternalReportActivity: (tenantId) => ({ user: { tenantId } }),
    DailyReportReminder: (tenantId) => ({ user: { tenantId } }),

    // KPI ve performans: kişiye, döneme ya da ekibe bağlı kayıtlar
    // (KpiDefinition ortak katalogdur, filtrelenmez)
    KpiAssignment: (tenantId) => ({ user: { tenantId } }),
    KpiEvaluation: (tenantId) => ({ user: { tenantId } }),
    KpiEvaluationItem: (tenantId) => ({ evaluation: { user: { tenantId } } }),
    KpiAdjustment: (tenantId) => ({ evaluation: { user: { tenantId } } }),
    KpiPersonnelSnapshot: (tenantId) => ({ user: { tenantId } }),
    KpiObligation: (tenantId) => ({ snapshot: { user: { tenantId } } }),
    KpiWorkDay: (tenantId) => ({ snapshot: { user: { tenantId } } }),
    KpiHistoricalChange: (tenantId) => ({ snapshot: { user: { tenantId } } }),
    PerformanceReview: (tenantId) => ({ employee: { tenantId } }),
    PerformanceReviewAnswer: (tenantId) => ({ review: { employee: { tenantId } } }),
    DepartmentRating: (tenantId) => ({ period: { tenantId } }),
    DepartmentRatingAnswer: (tenantId) => ({ rating: { period: { tenantId } } }),
    DepartmentKpi: (tenantId) => ({ team: { tenantId } }),
    DepartmentKpiResult: (tenantId) => ({ kpi: { team: { tenantId } } }),
    PersonalKpi: (tenantId) => ({ user: { tenantId } }),
    PersonalKpiResult: (tenantId) => ({ kpi: { user: { tenantId } } }),
    DevelopmentGoal: (tenantId) => ({ user: { tenantId } }),
};
/** Koşul eklenen okuma / toplu işlemler */
const WHERE_OPERATIONS = new Set([
    "findMany",
    "findFirst",
    "findFirstOrThrow",
    "count",
    "aggregate",
    "groupBy",
    "updateMany",
    "updateManyAndReturn",
    "deleteMany",
]);

/** Tek kayıt işlemleri: where'e koşul eklenir (Prisma buna izin verir) */
const UNIQUE_OPERATIONS = new Set([
    "findUnique",
    "findUniqueOrThrow",
    "update",
    "delete",
    "upsert",
]);

type AnyArgs = Record<string, unknown> & {
    where?: Record<string, unknown>;
    data?: unknown;
    create?: unknown;
};

/** Veri ilişki biçiminde mi yazılmış (connect / create...)? O zaman tenant da öyle bağlanır */
function usesRelationInput(data: Record<string, unknown>): boolean {
    return Object.values(data).some(
        (value) =>
            typeof value === "object" &&
            value !== null &&
            !Array.isArray(value) &&
            !(value instanceof Date) &&
            ("connect" in value || "create" in value || "connectOrCreate" in value),
    );
}

/** Yeni kayda firmayı yazar; başka firmaya kayıt açılmasını engeller */
function withTenant(data: unknown, tenantId: number): unknown {
    if (typeof data !== "object" || data === null || Array.isArray(data)) return data;
    const record = data as Record<string, unknown>;

    if ("tenantId" in record) {
        if (record.tenantId !== tenantId) {
            throw new Error("Başka bir firmaya kayıt eklenemez.");
        }
        return record;
    }
    if ("tenant" in record) return record;

    return usesRelationInput(record)
        ? { ...record, tenant: { connect: { id: tenantId } } }
        : { ...record, tenantId };
}

export const tenantFilter = Prisma.defineExtension({
    name: "tenant-filter",
    query: {
        $allModels: {
            async $allOperations({ model, operation, args, query }) {
                const tenantId = currentTenantId();
                if (tenantId === undefined) return query(args);

                const ownColumn = TENANT_SCOPED_MODELS.has(model);
                const relationScope = TENANT_RELATION_SCOPES[model];
                if (!ownColumn && !relationScope) return query(args);

                // Eklenecek koşul: kendi sütunu varsa tenantId, yoksa bağlı kayıt üzerinden
                const scope = ownColumn ? { tenantId } : relationScope!(tenantId);
                const next = { ...(args as AnyArgs) };

                if (WHERE_OPERATIONS.has(operation)) {
                    next.where = next.where ? { AND: [next.where, scope] } : scope;
                } else if (UNIQUE_OPERATIONS.has(operation)) {
                    const where = next.where ?? {};
                    const and = where.AND === undefined ? [] : [where.AND].flat();
                    next.where = { ...where, AND: [...and, scope] };
                    if (ownColumn && operation === "upsert") {
                        next.create = withTenant(next.create, tenantId);
                    }
                }

                if (ownColumn && operation === "create") {
                    next.data = withTenant(next.data, tenantId);
                } else if (
                    ownColumn &&
                    (operation === "createMany" || operation === "createManyAndReturn")
                ) {
                    next.data = Array.isArray(next.data)
                        ? next.data.map((item) => withTenant(item, tenantId))
                        : withTenant(next.data, tenantId);
                }

                return query(next as typeof args);
            },
        },
    },
});