-- Proje Yönetimi yeni modül (Akkaş'tan alındı). Demo firmasında (id 1) bütün
-- modüller açık olduğu için ona da açılır. Kodlar: src/constants/tenant-modules.ts
INSERT INTO "TenantModule" ("tenantId", "moduleCode")
SELECT 1, 'proje'
WHERE EXISTS (SELECT 1 FROM "Tenant" WHERE "id" = 1)
ON CONFLICT DO NOTHING;
