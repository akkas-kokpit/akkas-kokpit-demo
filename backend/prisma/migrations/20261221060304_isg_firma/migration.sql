/*
  Warnings:

  - A unique constraint covering the columns `[tenantId,matchKey]` on the table `IsgFirm` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `tenantId` to the `IsgFirm` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "IsgFirm_matchKey_key";

-- AlterTable
ALTER TABLE "IsgFirm" ADD COLUMN     "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "IsgFirm" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "IsgFirm_tenantId_idx" ON "IsgFirm"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "IsgFirm_tenantId_matchKey_key" ON "IsgFirm"("tenantId", "matchKey");

-- AddForeignKey
ALTER TABLE "IsgFirm" ADD CONSTRAINT "IsgFirm_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
