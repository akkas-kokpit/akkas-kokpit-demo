-- Bordro ve İSG Takip firmaya ayrıldı (çok firmalı yapı).
-- Mevcut kayıtlar 1 numaralı firmaya (Akkaş) bağlanır: sütun DEFAULT 1 ile eklenip default kaldırılır.

-- DropIndex
DROP INDEX "IsgTrainingType_name_key";

-- DropIndex
DROP INDEX "PayrollAdjustmentType_code_key";

-- DropIndex
DROP INDEX "PayrollPeriod_year_month_key";

-- AlterTable
ALTER TABLE "IsgMachine" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "IsgMachine" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "IsgTrainingType" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "IsgTrainingType" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayrollAdjustmentType" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PayrollAdjustmentType" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayrollEmployerContact" DROP CONSTRAINT "PayrollEmployerContact_pkey",
DROP COLUMN "id",
ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1,
ADD CONSTRAINT "PayrollEmployerContact_pkey" PRIMARY KEY ("tenantId");
ALTER TABLE "PayrollEmployerContact" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayrollPeriod" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PayrollPeriod" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayrollSgkDocument" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PayrollSgkDocument" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "IsgMachine_tenantId_idx" ON "IsgMachine"("tenantId");

-- CreateIndex
CREATE INDEX "IsgTrainingType_tenantId_idx" ON "IsgTrainingType"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "IsgTrainingType_tenantId_name_key" ON "IsgTrainingType"("tenantId", "name");

-- CreateIndex
CREATE INDEX "PayrollAdjustmentType_tenantId_idx" ON "PayrollAdjustmentType"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollAdjustmentType_tenantId_code_key" ON "PayrollAdjustmentType"("tenantId", "code");

-- CreateIndex
CREATE INDEX "PayrollPeriod_tenantId_idx" ON "PayrollPeriod"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollPeriod_tenantId_year_month_key" ON "PayrollPeriod"("tenantId", "year", "month");

-- CreateIndex
CREATE INDEX "PayrollSgkDocument_tenantId_idx" ON "PayrollSgkDocument"("tenantId");

-- AddForeignKey
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollAdjustmentType" ADD CONSTRAINT "PayrollAdjustmentType_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollSgkDocument" ADD CONSTRAINT "PayrollSgkDocument_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollEmployerContact" ADD CONSTRAINT "PayrollEmployerContact_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IsgTrainingType" ADD CONSTRAINT "IsgTrainingType_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IsgMachine" ADD CONSTRAINT "IsgMachine_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;