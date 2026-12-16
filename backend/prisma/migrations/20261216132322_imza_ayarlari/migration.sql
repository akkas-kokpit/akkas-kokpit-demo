-- CreateTable
CREATE TABLE "SignatureSettings" (
    "tenantId" INTEGER NOT NULL,
    "companyName" TEXT,
    "socialHandle" TEXT,
    "officePhone" TEXT,
    "website" TEXT,
    "websiteUrl" TEXT,
    "address" TEXT,
    "privacyNoticeUrl" TEXT,
    "instagramUrl" TEXT,
    "twitterUrl" TEXT,
    "facebookUrl" TEXT,
    "youtubeUrl" TEXT,
    "nameColor" TEXT,
    "lineColor" TEXT,
    "legalText" TEXT,
    "logoFile" TEXT,
    "logoAlt" TEXT,
    "brandsFile" TEXT,
    "brandsAlt" TEXT,
    "sloganFile" TEXT,
    "sloganAlt" TEXT,
    "updatedById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SignatureSettings_pkey" PRIMARY KEY ("tenantId")
);

-- AddForeignKey
ALTER TABLE "SignatureSettings" ADD CONSTRAINT "SignatureSettings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Demo firmasına (id 1) bugünkü Akkaş imzası: imzalar değişmeden aynı kalır.
-- Görseller frontend public/imza klasöründeki hazır dosyalar ("asset:").
INSERT INTO "SignatureSettings" (
  "tenantId", "companyName", "socialHandle", "officePhone", "website", "websiteUrl",
  "address", "privacyNoticeUrl", "instagramUrl", "twitterUrl", "facebookUrl", "youtubeUrl",
  "nameColor", "lineColor", "legalText",
  "logoFile", "logoAlt", "brandsFile", "brandsAlt", "sloganFile", "sloganAlt", "updatedAt"
)
SELECT
  1, 'Akkaş Group', 'akkasgroup', '0 216 450 60 07', 'www.akkasgroup.com', 'https://www.akkasgroup.com/',
  'Uzunçayır Cad. Akkaş Plaza No:51 Kadıköy-İstanbul', 'https://akkasgroup.com/',
  'https://www.instagram.com/akkasgroup/', 'https://twitter.com/akkasgroup',
  'https://www.facebook.com/akkasgroup/', 'https://www.youtube.com/@akkasgroup',
  '#1F8FA8', '#4FC3DA',
  'Bu e-posta ve ekleri, e-postada gönderildiği belirtilen kişi/kişilere özel ve gizli olup; 6698 sayılı Kişisel Verilerin Korunması Kanunu ve 25 Mayıs 2018 tarihli Avrupa Birliği Genel Veri Koruma Tüzüğü (“GDPR”) kapsamında kişisel veriler içerebilmektedir. Bu e-posta ve eklerinin tarafınıza gönderim amacı ile bağlantılı, sınırlı ve ölçülü olarak kullanılması kanuni bir zorunluluktur. E-postanın içermekte olduğu kişisel veriler, gönderim amacı dışında işlenemez, çoğaltılamaz, arşivlenemez, ilgili kişinin ve şirketimizin onayı olmaksızın üçüncü kişilere aktarılamaz. Kişisel verilerin gönderim amacı gerçekleştiğinde yasal süreler içerisinde tarafınızdan imha edilmesi gerekmektedir. Sizlere aktarılan kişisel verilerin, hukuka aykırı olarak işlenmesinin ve erişilmesinin önlenmesi, ve bunların güvenliğinin sağlanmasına ilişkin sorumluluklarınızın bulunduğunu hatırlatırız. Bu e-postanın muhatabı olmamanıza rağmen size ulaşmış olması halinde e-postayı derhal imha ederek bu durumu gecikmeksizin tarafımıza bildirmenizi rica ederiz.',
  'asset:logo.png', 'Akkaş Group - 27. yıl',
  'asset:markalar.png', 'Aker Patent, Akkaş OSGB, AYA, Erkan Akkaş Danışmanlık, Akkaş STS, Akkaş Akademi, Akkaş KVK, Akkaş Teknoloji, Akkaş Karbon',
  'asset:slogan.png', '27 yıldır A''dan Z''ye Danışmanlık...',
  CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "Tenant" WHERE "id" = 1);