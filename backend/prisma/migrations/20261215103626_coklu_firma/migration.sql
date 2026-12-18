-- Çok firmalı yapı, 1. adım: firma tablosu ve kullanıcıların firmaya bağlanması.
-- Var olan bütün kullanıcılar ilk firmaya (id 1, Akkaş) bağlanır.

-- CreateTable
CREATE TABLE "Tenant" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TenantModule" (
    "tenantId" INTEGER NOT NULL,
    "moduleCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TenantModule_pkey" PRIMARY KEY ("tenantId","moduleCode")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_slug_key" ON "Tenant"("slug");

-- AddForeignKey
ALTER TABLE "TenantModule" ADD CONSTRAINT "TenantModule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- İlk firma: Demo (mevcut test hesapları)
INSERT INTO "Tenant" ("id", "slug", "name", "updatedAt")
VALUES (1, 'demo', 'Demo', CURRENT_TIMESTAMP);

-- id'yi elle verdiğimiz için sayaç ilerletilir; yeni firma 2'den başlar
SELECT setval(pg_get_serial_sequence('"Tenant"', 'id'), 1);

-- Var olan kullanıcılar firma 1'e bağlanır, sonra varsayılan kaldırılır
ALTER TABLE "User" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "User" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "User_tenantId_idx" ON "User"("tenantId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;