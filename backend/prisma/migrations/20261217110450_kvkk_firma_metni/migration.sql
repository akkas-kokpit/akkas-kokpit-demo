-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "kvkkEmail" TEXT,
ADD COLUMN     "legalAddress" TEXT,
ADD COLUMN     "legalName" TEXT;

-- CreateTable
CREATE TABLE "TenantDisclosure" (
    "id" SERIAL NOT NULL,
    "tenantId" INTEGER NOT NULL,
    "version" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TenantDisclosure_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TenantDisclosure_tenantId_createdAt_idx" ON "TenantDisclosure"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TenantDisclosure_tenantId_version_key" ON "TenantDisclosure"("tenantId", "version");

-- AddForeignKey
ALTER TABLE "TenantDisclosure" ADD CONSTRAINT "TenantDisclosure_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
