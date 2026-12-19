# Cloudflare Workers + D1 Kurulum Rehberi (Orbit Prompts API)

Bu rehberle herkesin ücretsiz olarak prompt okuyup yükleyebileceği kalıcı bir SQLite (D1) API ayağa kaldırabilirsiniz.

## 1. Cloudflare hesabı ve Wrangler CLI

```powershell
cd c:\Users\bilgi\Desktop\Orbit\cloudflare\worker
npx wrangler login
```

Tarayıcı açılır, ücretsiz Cloudflare hesabınızla giriş yapın.

## 2. D1 SQLite veritabanı oluştur

```powershell
npx wrangler d1 create orbit-prompts
```

Çıktıdaki `database_id` değerini `cloudflare/worker/wrangler.toml` içindeki `REPLACE_WITH_YOUR_D1_DATABASE_ID` alanına yapıştırın.

## 3. Şemayı uygula

```powershell
npx wrangler d1 execute orbit-prompts --remote --file=./schema.sql
```

## 4. (İsteğe bağlı) Silme yetkisi için admin anahtarı tanımla

```powershell
npx wrangler secret put ADMIN_KEY
```

İstediğiniz güçlü bir anahtarı girin. Bu anahtar olmadan kimse `DELETE /prompts/:id` ile başkalarının promptlarını silemez.

## 5. Worker'ı yayınla

```powershell
npx wrangler deploy
```

Çıktıda şu tarz bir adres alırsınız:

```text
https://orbit-prompts-api.<kullanici-adiniz>.workers.dev
```

## 6. Orbit'e bağla

1. `Orbit.exe` açın → **Ayarlar** → **Topluluk Prompt API adresi** alanına yukarıdaki URL'yi yapıştırın ve **Kaydet**'e basın.
2. Artık **Promptlar** ekranından yüklenen ve okunan promptlar doğrudan Cloudflare D1 veritabanına yazılır ve herkeste görünür.
3. Bu alan boş bırakılırsa Orbit otomatik olarak yerel `%APPDATA%\Orbit\desktop-state.json` dosyasını kullanmaya devam eder.

## Notlar

- Ücretsiz planda günlük 100.000 istek ve kalıcı D1 SQLite dahildir; uyku modu yoktur.
- Moderasyon isterseniz `src/index.js` içinde `INSERT` satırındaki `approved` değerini `1` yerine `0` yaparak yalnızca onayladığınız kayıtları gösterebilirsiniz.
