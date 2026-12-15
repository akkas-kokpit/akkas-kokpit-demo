-- Çok firmalı yapı: demirbaş cihazları ve kategorileri firmaya ait.
-- Var olan kayıtlar Demo firmasına (id 1) bağlanır.

-- Kategori adı artık firma içinde tekil
DROP INDEX "AssetCategory_name_key";

-- AlterTable
ALTER TABLE "AssetCategory" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "AssetCategory" ALTER COLUMN "tenantId" DROP DEFAULT;

ALTER TABLE "PersonnelAsset" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PersonnelAsset" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "AssetCategory_tenantId_name_key" ON "AssetCategory"("tenantId", "name");
CREATE INDEX "PersonnelAsset_tenantId_idx" ON "PersonnelAsset"("tenantId");

-- AddForeignKey
ALTER TABLE "AssetCategory" ADD CONSTRAINT "AssetCategory_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonnelAsset" ADD CONSTRAINT "PersonnelAsset_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;