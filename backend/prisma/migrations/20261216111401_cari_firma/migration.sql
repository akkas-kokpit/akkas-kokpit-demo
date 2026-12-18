-- Cari firmalar ve cari aktarım geçmişi firmaya bağlanıyor.
-- Mevcut kayıtlar Demo firmasına (id 1) bağlanır.

-- Customer: firma sütunu
ALTER TABLE "Customer" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Customer" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CustomerImport: firma sütunu
ALTER TABLE "CustomerImport" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "CustomerImport" ALTER COLUMN "tenantId" DROP DEFAULT;

-- Cari aktarım anahtarı artık firma içinde tekil
DROP INDEX "Customer_importKey_key";
CREATE UNIQUE INDEX "Customer_tenantId_importKey_key" ON "Customer"("tenantId", "importKey");
CREATE INDEX "Customer_tenantId_idx" ON "Customer"("tenantId");

-- Yabancı anahtarlar
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CustomerImport" ADD CONSTRAINT "CustomerImport_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;