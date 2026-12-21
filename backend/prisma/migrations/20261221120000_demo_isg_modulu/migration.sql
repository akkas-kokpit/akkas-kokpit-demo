-- İSG Ziyaret Takvimi yeni modül (Akkaş'tan alındı). Firma 1'de bütün
-- modüller açık olduğu için ona da açılır. Kodlar: src/constants/tenant-modules.ts
INSERT INTO "TenantModule" ("tenantId", "moduleCode")
SELECT 1, 'isg'
WHERE EXISTS (SELECT 1 FROM "Tenant" WHERE "id" = 1)
ON CONFLICT DO NOTHING;
