# Kokpit Demo – sunucu kurulumu

Akkaş Kokpit ile aynı sunucuda (213.32.21.117, kullanıcı `debian`) çalışır.
Ayrı klasör, ayrı konteyner adları (`kokpit-demo-…`), ayrı veritabanı ve ayrı portlar kullanır.
Akkaş Kokpit'in klasörlerine, konteynerlerine ve SSH anahtarına dokunulmaz.

| Ortam | Dal | Klasör | Adres |
|---|---|---|---|
| Canlı | main | ~/kokpit-demo/prod | http://213.32.21.117:8095 |
| Test | develop | ~/kokpit-demo/dev | http://213.32.21.117:8097 |

Aşağıdaki komutlar sunucuda, `ssh debian@213.32.21.117` ile bağlandıktan sonra çalıştırılır.

## 1. Portların boş olduğunu kontrol et
```bash
ss -tln | grep -E ':(8095|8096|8097|8098)\b' || echo "Portlar boş"
```
"Portlar boş" yazmazsa DURUN; compose dosyalarındaki portlar değiştirilmeli.

## 2. Sunucunun repoyu okuyabilmesi için deploy key
```bash
ssh-keygen -t ed25519 -f ~/.ssh/kokpit_demo_github -N "" -C "kokpit-demo-sunucu"
cat >> ~/.ssh/config <<'CFG'

Host github-kokpit-demo
  HostName github.com
  User git
  IdentityFile ~/.ssh/kokpit_demo_github
  IdentitiesOnly yes
CFG
cat ~/.ssh/kokpit_demo_github.pub
```
Çıkan satırı GitHub'da **akkas-kokpit-demo → Settings → Deploy keys → Add deploy key** ekranına yapıştırın.
"Allow write access" İŞARETLEMEYİN.

## 3. Repoyu iki klasöre indir
```bash
mkdir -p ~/kokpit-demo && cd ~/kokpit-demo
git clone -b main    git@github-kokpit-demo:akkas-kokpit/akkas-kokpit-demo.git prod
git clone -b develop git@github-kokpit-demo:akkas-kokpit/akkas-kokpit-demo.git dev
cp prod/sunucu/kokpit-demo-deploy.sh ~/kokpit-demo/deploy.sh && chmod +x ~/kokpit-demo/deploy.sh
```

## 4. Her ortam için .env oluştur (anahtarlar otomatik üretilir)
```bash
for E in prod dev; do
  PORT=$([ "$E" = prod ] && echo 8095 || echo 8097)
  cat > ~/kokpit-demo/$E/.env <<ENV
APP_PUBLIC_URL=http://213.32.21.117:$PORT
POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$(openssl rand -hex 32)
PERSONNEL_ENCRYPTION_KEY=$(openssl rand -base64 32)
INITIAL_PASSWORD=Demo$(openssl rand -hex 4)!
PDKS_QR_CODE=$(openssl rand -hex 16)
PDKS_QR_OUT_CODE=$(openssl rand -hex 16)
MAIL_ENABLED=false
ENV
  chmod 600 ~/kokpit-demo/$E/.env
done
grep -H -E 'INITIAL_PASSWORD|PDKS_QR' ~/kokpit-demo/*/.env
```
Son satırın çıktısını saklayın: ilk giriş şifreleri ve QR kodları burada.
`PERSONNEL_ENCRYPTION_KEY` sonradan DEĞİŞTİRİLMEMELİ (şifreli personel bilgileri okunamaz olur).

## 5. İlk kez başlat
```bash
~/kokpit-demo/deploy.sh prod
~/kokpit-demo/deploy.sh dev
docker ps --filter name=kokpit-demo
```
Sekiz konteyner "Up" görünmeli. Veritabanı tabloları backend açılırken otomatik oluşur.

## 6. Test yöneticisi ve bütün yetkiler (her ortam için bir kez)
```bash
cd ~/kokpit-demo/prod
docker exec -it kokpit-demo-prod-backend npm run create:user -- Test Yonetici test@ornek.com ADMIN
docker exec -i kokpit-demo-prod-database psql -U kokpit -d kokpit_demo_prod < sunucu/admin-tum-yetkiler.sql

cd ~/kokpit-demo/dev
docker exec -it kokpit-demo-dev-backend npm run create:user -- Test Yonetici test@ornek.com ADMIN
docker exec -i kokpit-demo-dev-database psql -U kokpit -d kokpit_demo_dev < sunucu/admin-tum-yetkiler.sql
```
Giriş şifresi, o ortamın .env dosyasındaki `INITIAL_PASSWORD`.

## 7. Güvenlik duvarı (gerekirse)
```bash
sudo ufw status
sudo ufw allow 8095/tcp && sudo ufw allow 8097/tcp   # ufw açıksa
```

## 8. Otomatik dağıtım (GitHub Actions)
Ayrı bir anahtar; yalnızca deploy.sh'yi çalıştırabilir, başka hiçbir komutu çalıştıramaz.
```bash
ssh-keygen -t ed25519 -f ~/kokpit_demo_actions -N "" -C "kokpit-demo-actions"
echo "command=\"$HOME/kokpit-demo/deploy.sh\",restrict $(cat ~/kokpit_demo_actions.pub)" >> ~/.ssh/authorized_keys
cat ~/kokpit_demo_actions
```
Çıkan özel anahtarın TAMAMINI (BEGIN ve END satırları dahil) GitHub'da
**akkas-kokpit-demo → Settings → Secrets and variables → Actions → New repository secret** ekranına
`DEMO_SERVER_SSH_KEY` adıyla ekleyin. Sonra sunucudaki kopyayı silin:
```bash
rm ~/kokpit_demo_actions ~/kokpit_demo_actions.pub
```
Bundan sonra develop'a birleştirilen her değişiklik test ortamına (8097), main'e birleştirilen her değişiklik canlıya (8095) otomatik çıkar.

## Notlar
- HTTP üzerinden telefonda kamera (QR okutma) ve telefon bildirimleri çalışmaz; bunlar için alan adı + HTTPS gerekir.
- Teşvik Kokpit / OSGB entegrasyonu: bu sistemler kayıtlarını Akkaş Kokpit'e gönderiyor. Demo'ya da göndermeleri için
  Teşvik Kokpit tarafında ayar gerekir; `.env`'ye `TESVIK_INTEGRATION_API_KEY` / `OSGB_INTEGRATION_API_KEY` eklenince demo kabul etmeye hazırdır.
