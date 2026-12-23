-- Akkaş eşitleme 5: bordro (SGK işyerleri, işveren bilgisi, muhasebe hesapları, personel parametreleri,
-- rapor belgesi kayıtları) ve santral akşam raporu firmaya ayrıldı.
-- Mevcut kayıtlar 1 numaralı firmaya (Akkaş) bağlanır: sütun DEFAULT 1 ile eklenip default kaldırılır.

-- DropIndex
DROP INDEX "PayrollSgkWorkplace_companyId_name_key";

-- DropIndex
DROP INDEX "SwitchboardDailyReport_reportDate_key";

-- AlterTable
ALTER TABLE "PayrollAccountingAccount" DROP CONSTRAINT "PayrollAccountingAccount_pkey",
ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1,
ADD CONSTRAINT "PayrollAccountingAccount_pkey" PRIMARY KEY ("tenantId", "key");
ALTER TABLE "PayrollAccountingAccount" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayrollParameterSet" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PayrollParameterSet" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayrollSgkWorkplace" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PayrollSgkWorkplace" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayrollSickReportFileLog" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PayrollSickReportFileLog" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayrollWorkplace" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PayrollWorkplace" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "SwitchboardDailyReport" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "SwitchboardDailyReport" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "PayrollParameterSet_tenantId_idx" ON "PayrollParameterSet"("tenantId");

-- CreateIndex
CREATE INDEX "PayrollSgkWorkplace_tenantId_idx" ON "PayrollSgkWorkplace"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollSgkWorkplace_tenantId_companyId_name_key" ON "PayrollSgkWorkplace"("tenantId", "companyId", "name");

-- CreateIndex
CREATE INDEX "PayrollSickReportFileLog_tenantId_idx" ON "PayrollSickReportFileLog"("tenantId");

-- CreateIndex
CREATE INDEX "PayrollWorkplace_tenantId_idx" ON "PayrollWorkplace"("tenantId");

-- CreateIndex
CREATE INDEX "SwitchboardDailyReport_tenantId_idx" ON "SwitchboardDailyReport"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "SwitchboardDailyReport_tenantId_reportDate_key" ON "SwitchboardDailyReport"("tenantId", "reportDate");

-- AddForeignKey
ALTER TABLE "SwitchboardDailyReport" ADD CONSTRAINT "SwitchboardDailyReport_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollSgkWorkplace" ADD CONSTRAINT "PayrollSgkWorkplace_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollSickReportFileLog" ADD CONSTRAINT "PayrollSickReportFileLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollAccountingAccount" ADD CONSTRAINT "PayrollAccountingAccount_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollWorkplace" ADD CONSTRAINT "PayrollWorkplace_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollParameterSet" ADD CONSTRAINT "PayrollParameterSet_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;