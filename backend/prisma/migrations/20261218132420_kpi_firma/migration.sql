-- KPI dönemleri, yetkinlikler ve karne ayarları firmaya bağlanıyor. Mevcut kayıtlar Demo'ya (id 1).

-- DropIndex
DROP INDEX "KpiPeriod_startDate_endDate_key";

-- AlterTable
ALTER TABLE "KpiPeriod" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "KpiPeriod" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PerformanceCompetency" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PerformanceCompetency" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable: karne ayarı tek satır (id = 1) yerine firma başına bir satır
ALTER TABLE "PerformanceSetting" DROP CONSTRAINT "PerformanceSetting_pkey",
DROP COLUMN "id",
ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1,
ADD CONSTRAINT "PerformanceSetting_pkey" PRIMARY KEY ("tenantId");
ALTER TABLE "PerformanceSetting" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "KpiPeriod_tenantId_startDate_endDate_key" ON "KpiPeriod"("tenantId", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "PerformanceCompetency_tenantId_idx" ON "PerformanceCompetency"("tenantId");

-- AddForeignKey
ALTER TABLE "KpiPeriod" ADD CONSTRAINT "KpiPeriod_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceCompetency" ADD CONSTRAINT "PerformanceCompetency_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKeySSS
ALTER TABLE "PerformanceSetting" ADD CONSTRAINT "PerformanceSetting_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;