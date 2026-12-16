/*
  Warnings:

  - A unique constraint covering the columns `[pdksQrInCode]` on the table `Tenant` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[pdksQrOutCode]` on the table `Tenant` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "pdksQrInCode" TEXT,
ADD COLUMN     "pdksQrOutCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_pdksQrInCode_key" ON "Tenant"("pdksQrInCode");

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_pdksQrOutCode_key" ON "Tenant"("pdksQrOutCode");
