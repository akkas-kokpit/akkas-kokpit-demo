-- Demo firmasında (id 1) bütün modüller açık: mevcut test hesapları
-- hiçbir sayfayı kaybetmesin. Kodlar: src/constants/tenant-modules.ts
INSERT INTO "TenantModule" ("tenantId", "moduleCode")
SELECT 1, code
FROM (VALUES
    ('kisiler'),
    ('izin'),
    ('kis'),
    ('demirbas'),
    ('yazilim-talepleri'),
    ('resepsiyon'),
    ('bilgi-merkezi'),
    ('mail-imza'),
    ('csys'),
    ('arac'),
    ('gunluk-rapor'),
    ('checkup'),
    ('satis'),
    ('tahsilat'),
    ('kpi')
) AS modules(code);