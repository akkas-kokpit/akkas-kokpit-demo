/*
  Warnings:

  - A unique constraint covering the columns `[tenantId,number]` on the table `Offer` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[tenantId,name]` on the table `OfferArea` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[tenantId,code]` on the table `OfferArea` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `tenantId` to the `Offer` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tenantId` to the `OfferArea` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Offer_number_key";

-- DropIndex
DROP INDEX "OfferArea_code_key";

-- DropIndex
DROP INDEX "OfferArea_name_key";

-- AlterTable
ALTER TABLE "Offer" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Offer" ALTER COLUMN "tenantId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "OfferArea" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "OfferArea" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "Offer_tenantId_number_key" ON "Offer"("tenantId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "OfferArea_tenantId_name_key" ON "OfferArea"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "OfferArea_tenantId_code_key" ON "OfferArea"("tenantId", "code");

-- AddForeignKey
ALTER TABLE "OfferArea" ADD CONSTRAINT "OfferArea_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
