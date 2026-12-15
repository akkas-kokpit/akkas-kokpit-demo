-- Çok firmalı yapı: resepsiyon ayar listeleri (lokasyon, ziyaret amacı,
-- kargo firması, paket türü) ve kargo ayarları firmaya ait.
-- Var olan kayıtlar Demo firmasına (id 1) bağlanır.

-- Adlar artık firma içinde tekil
DROP INDEX "VisitLocation_name_key";
DROP INDEX "VisitPurpose_name_key";
DROP INDEX "ShipmentCarrier_name_key";
DROP INDEX "ShipmentPackageType_name_key";

-- AlterTable
ALTER TABLE "VisitLocation" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "VisitLocation" ALTER COLUMN "tenantId" DROP DEFAULT;

ALTER TABLE "VisitPurpose" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "VisitPurpose" ALTER COLUMN "tenantId" DROP DEFAULT;

ALTER TABLE "ShipmentCarrier" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "ShipmentCarrier" ALTER COLUMN "tenantId" DROP DEFAULT;

ALTER TABLE "ShipmentPackageType" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "ShipmentPackageType" ALTER COLUMN "tenantId" DROP DEFAULT;

-- Kargo ayarları: tek satır (id 1) yerine firma başına bir satır.
-- Var olan satır (id 1) zaten Demo firmasının (id 1) satırı olur.
ALTER TABLE "ShipmentSettings" RENAME COLUMN "id" TO "tenantId";
ALTER TABLE "ShipmentSettings" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "VisitLocation_tenantId_name_key" ON "VisitLocation"("tenantId", "name");
CREATE UNIQUE INDEX "VisitPurpose_tenantId_name_key" ON "VisitPurpose"("tenantId", "name");
CREATE UNIQUE INDEX "ShipmentCarrier_tenantId_name_key" ON "ShipmentCarrier"("tenantId", "name");
CREATE UNIQUE INDEX "ShipmentPackageType_tenantId_name_key" ON "ShipmentPackageType"("tenantId", "name");

-- AddForeignKey
ALTER TABLE "VisitLocation" ADD CONSTRAINT "VisitLocation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VisitPurpose" ADD CONSTRAINT "VisitPurpose_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShipmentCarrier" ADD CONSTRAINT "ShipmentCarrier_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShipmentPackageType" ADD CONSTRAINT "ShipmentPackageType_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShipmentSettings" ADD CONSTRAINT "ShipmentSettings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
