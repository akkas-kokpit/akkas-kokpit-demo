-- Çok firmalı yapı: ÇSYS QR lokasyonları firmaya ait.
-- Var olan lokasyonlar Demo firmasına (id 1) bağlanır.

-- AlterTable
ALTER TABLE "PdksLocation" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PdksLocation" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "PdksLocation_tenantId_idx" ON "PdksLocation"("tenantId");

-- AddForeignKey
ALTER TABLE "PdksLocation" ADD CONSTRAINT "PdksLocation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;