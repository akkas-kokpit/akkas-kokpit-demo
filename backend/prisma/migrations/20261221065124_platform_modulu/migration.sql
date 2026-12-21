-- Koqpit Firma yönetimi (Firmalar ekranı). Satılmayan, Koqpit'in kendi modülü:
-- yalnız firmaları yöneten firmada (id 1, Akkaş) açılır. Kodlar: src/constants/tenant-modules.ts
INSERT INTO "TenantModule" ("tenantId", "moduleCode")
SELECT 1, 'platform'
WHERE EXISTS (SELECT 1 FROM "Tenant" WHERE "id" = 1)
ON CONFLICT DO NOTHING;