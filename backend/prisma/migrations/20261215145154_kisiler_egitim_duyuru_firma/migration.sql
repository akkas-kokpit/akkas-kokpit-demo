-- Çok firmalı yapı: grup şirketleri, unvanlar, eğitimler ve duyurular firmaya ait.
-- Var olan kayıtlar Demo firmasına (id 1) bağlanır.

-- Adlar artık firma içinde tekil
DROP INDEX "GroupCompany_name_key";
DROP INDEX "JobTitle_nameTr_key";

-- AlterTable
ALTER TABLE "GroupCompany" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "GroupCompany" ALTER COLUMN "tenantId" DROP DEFAULT;

ALTER TABLE "JobTitle" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "JobTitle" ALTER COLUMN "tenantId" DROP DEFAULT;

ALTER TABLE "TrainingTopic" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "TrainingTopic" ALTER COLUMN "tenantId" DROP DEFAULT;

ALTER TABLE "Announcement" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Announcement" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "GroupCompany_tenantId_name_key" ON "GroupCompany"("tenantId", "name");
CREATE UNIQUE INDEX "JobTitle_tenantId_nameTr_key" ON "JobTitle"("tenantId", "nameTr");
CREATE INDEX "TrainingTopic_tenantId_idx" ON "TrainingTopic"("tenantId");
CREATE INDEX "Announcement_tenantId_idx" ON "Announcement"("tenantId");

-- AddForeignKey
ALTER TABLE "GroupCompany" ADD CONSTRAINT "GroupCompany_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JobTitle" ADD CONSTRAINT "JobTitle_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TrainingTopic" ADD CONSTRAINT "TrainingTopic_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;