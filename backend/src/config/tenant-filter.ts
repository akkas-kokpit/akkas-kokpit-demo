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
]);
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

/** Tek kayıt işlemleri: where'e tenantId eklenir (Prisma buna izin verir) */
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
                if (tenantId === undefined || !TENANT_SCOPED_MODELS.has(model)) {
                    return query(args);
                }

                const next = { ...(args as AnyArgs) };

                if (WHERE_OPERATIONS.has(operation)) {
                    next.where = next.where ? { AND: [next.where, { tenantId }] } : { tenantId };
                } else if (UNIQUE_OPERATIONS.has(operation)) {
                    next.where = { ...next.where, tenantId };
                    if (operation === "upsert") next.create = withTenant(next.create, tenantId);
                }

                if (operation === "create") {
                    next.data = withTenant(next.data, tenantId);
                } else if (operation === "createMany" || operation === "createManyAndReturn") {
                    next.data = Array.isArray(next.data)
                        ? next.data.map((item) => withTenant(item, tenantId))
                        : withTenant(next.data, tenantId);
                }

                return query(next as typeof args);
            },
        },
    },
});