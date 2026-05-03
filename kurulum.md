# Yerel Kurulum Rehberi (Başka Bilgisayar + MongoDB)

Bu döküman **INGAPP** projesini yeni bir bilgisayarda, **MongoDB** veritabanı ile çalıştırmak için adımları özetler. Proje iki parçadan oluşur:

- **Ön yüz (istemci):** React + Vite — genelde `http://localhost:5173`
- **Arka uç (API):** Node.js + Express — varsayılan `http://localhost:5000`

Geliştirme modunda tarayıcıdaki `/api/*` istekleri Vite **proxy** ile arka uca yönlendirilir (`vite.config.js`).

---

## 1. Ön gereksinimler

| Yazılım | Not |
|--------|-----|
| **Node.js** | LTS sürüm (ör. 20.x veya 22.x) önerilir. [nodejs.org](https://nodejs.org) |
| **npm** | Node ile birlikte gelir. |
| **MongoDB** | Yerel kurulum veya **MongoDB Atlas** (bulut) bağlantı dizesi |

**MongoDB yerel kurulum (özet):**

- [MongoDB Community Server](https://www.mongodb.com/try/download/community) indirip kurun veya Docker ile çalıştırın.
- Varsayılan adres: `mongodb://127.0.0.1:27017`
- Veritabanı adı bağlantı dizesinde belirtilir (örnekte `proje_adi`).

**Atlas kullanıyorsanız:** Cluster oluşturup kullanıcı ve IP erişim listesini tanımlayın; **Connection string** kopyalanır (`mongodb+srv://...`).

---

## 2. Projeyi bilgisayara alma

Projeyi ZIP ile kopyalayın veya Git kullanıyorsanız:

```bash
git clone <repo-adresi>
cd INGAPP
```

Aşağıdaki komutlar **`INGAPP`** klasörünü kök kabul eder.

---

## 3. Arka uç (server) kurulumu

### 3.1 Bağımlılıklar

```bash
cd server
npm install
```

### 3.2 Ortam değişkenleri (`.env`)

`server` klasöründe **`.env`** dosyası oluşturun (repoda örnek verilmez; `.gitignore` içinde gizli tutulur).

Örnek şablon:

```env
# MongoDB — yerel
MONGODB_URI=mongodb://127.0.0.1:27017/proje_adi

# MongoDB — Atlas örneği (kendi kullanıcı/parola ile)
# MONGODB_URI=mongodb+srv://KULLANICI:SIFRE@cluster0.xxxxx.mongodb.net/proje_adi?retryWrites=true&w=majority

# JWT ile oturum imzası — üretimde güçlü ve gizli tutun
JWT_SECRET=buraya_uzun_ve_tahmin_edilmesi_zor_bir_metin

# API dinleme portu
PORT=5000

# CORS: tarayıcıdan hangi adreslerin API’ye erişeceği (virgülle çoklu)
CLIENT_URL=http://localhost:5173

# (İsteğe bağlı) Harici servisler — kullanılmıyorsa boş bırakılabilir
EXTERNAL_API_BASE_URL=
EXTERNAL_API_KEY=
```

- **`MONGODB_URI`:** Başka bilgisayarda Mongo farklı host’taysa burayı o makineye göre güncelleyin.
- **`JWT_SECRET`:** En az 32 karakter rastgele bir dize kullanmak iyi bir pratiktir.
- **`CLIENT_URL`:** Ön yüzü farklı portta çalıştırırsanız (ör. `http://localhost:3000`) burayı aynı şekilde yazın.

### 3.3 Sunucuyu başlatma

```bash
cd server
npm start
```

Geliştirme için dosya değişince yeniden başlatan:

```bash
npm run dev
```

Konsolda `Server running on http://localhost:5000` benzeri bir çıktı görmelisiniz.  
Sağlık kontrolü: tarayıcıda veya `curl` ile `http://localhost:5000/health` → `{ "ok": true }`.

---

## 4. Ön yüz (Vite) kurulumu

Yeni bir terminalde, proje **kök** klasöründe (`INGAPP`):

```bash
cd INGAPP
npm install
npm run dev
```

Varsayılan adres: **http://localhost:5173**

Geliştirmede **ekstra bir şey tanımlamanız gerekmez:** `Vite`, `/api` ve `/uploads` yollarını `http://127.0.0.1:5000` adresine proxy eder.

---

## 5. İlk kullanıcı ve admin

1. Uygulamadan **Kayıt ol** ile normal bir hesap oluşturun.
2. İlk admini veritabanından atamak genelde en pratik yoldur:
   - **MongoDB Compass** veya `mongosh` ile `users` koleksiyonunda kendi kaydınızı bulun.
   - `role` alanını `"admin"` yapın.

Bundan sonra `/admin/login` üzerinden yönetim paneline girebilirsiniz (akış uygulamanıza göre değişebilir; giriş e-posta/şifre ile yapılır).

---

## 6. Üretim derlemesi (isteğe bağlı)

Ön yüzü statik derlemek:

```bash
cd INGAPP
npm run build
```

Çıktı `dist/` içindedir. Bu dosyaları bir web sunucusu veya Node ile servis edebilirsiniz.

**Önemli:** `npm run build` sonrası tarayıcı **Vite proxy kullanmaz.** API adresi için kök dizinde `.env` veya `.env.production` içinde tanımlayın:

```env
VITE_API_BASE_URL=http://localhost:5000
```

Veya API ile aynı alan adında `/api` reverse proxy kullanıyorsanız:

```env
VITE_API_BASE_URL=
```

(boş bırakınca istekler sayfanın kendi kökenine gider; nginx/Caddy gibi sunucuda `/api` backend’e yönlendirilmelidir.)

Arka uç için `server` içinde `CLIENT_URL` üretim domain’inizi içerecek şekilde güncellenmelidir.

---

## 7. Sorun giderme

| Sorun | Olası neden |
|--------|-------------|
| `Sunucu JSON yerine HTML döndü` / parse hatası | Arka uç kapalı, yanlış port veya üretimde `VITE_API_BASE_URL` hatalı. |
| CORS hatası | `CLIENT_URL` ile ön yüz adresi uyuşmuyor. |
| Mongo bağlanamıyor | `MONGODB_URI` yanlış; Mongo servisi çalışmıyor; Atlas’ta IP whitelist. |
| 403 / kalp mesajları | Normal oyun kuralları; mağaza / abonelik demo akışı dokümantasyonuna bakın. |

---

## 8. İsteğe bağlı scriptler

- Rozet tohumlama (belirli e-postaya tüm rozetleri ekler):

```bash
npm run seed:badges-email -- ornek@eposta.com
```

(`MONGODB_URI` tanımlı `server/.env` gerekir.)

---

## Özet komut sırası (her açılışta)

**Terminal 1 — API**

```bash
cd server && npm install && npm start
```

**Terminal 2 — Arayüz**

```bash
cd INGAPP && npm install && npm run dev
```

Tarayıcı: **http://localhost:5173** — MongoDB çalışıyor ve `server/.env` doğru ise uygulama veritabanına bağlanır.
