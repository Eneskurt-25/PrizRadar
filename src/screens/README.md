# 📱 [Proje Adı]

[Projenin ne işe yaradığını ve hangi problemi çözdüğünü anlatan 2-3 cümlelik kısa ve net bir özet.]

---

## ✨ Özellikler

- **Kullanıcı Kimlik Doğrulama:** Supabase Auth ile güvenli kayıt ve giriş işlemleri.
- **Bulut Senkronizasyonu:** Verilerin Supabase veritabanında gerçek zamanlı olarak saklanması ve güncellenmesi.
- **CRUD İşlemleri:** Kayıt ekleme, listeleme, düzenleme ve silme desteği.
- **Modern Mobil Arayüz:** React Native ve TypeScript ile responsive ekran tasarımı.

---

## 📸 Ekran Görüntüleri

> Görselleri proje ana dizinindeki `screenshots` klasörüne ekleyip dosya adlarını aşağıda güncelleyebilirsin.

<p align="center">
  <img src="./screenshots/giris.png" width="230" alt="Giriş Ekranı" />
  <img src="./screenshots/anasayfa.png" width="230" alt="Ana Sayfa" />
  <img src="./screenshots/detay.png" width="230" alt="Detay Ekranı" />
</p>

---

## 🛠️ Kullanılan Teknolojiler

- **Mobil Framework:** React Native & Expo
- **Dil:** TypeScript
- **Backend & Veritabanı:** Supabase (PostgreSQL, Auth, Row Level Security)
- **Yerel Depolama:** AsyncStorage

---

## 🚀 Kurulum ve Çalıştırma

Projeyi kendi bilgisayarında çalıştırmak için aşağıdaki adımları izleyebilirsin.

### 1. Repoyu Klonla ve Bağımlılıkları Yükle

```bash
git clone [https://github.com/](https://github.com/)[kullanici-adin]/[repo-adin].git
cd [repo-adin]
npm install
```

### 2. Supabase Veritabanı Kurulumu

1. [Supabase](https://supabase.com/) üzerinde yeni bir proje oluştur.
2. Sol menüden **SQL Editor** sekmesine gir.
3. Bu repodaki `schema.sql` dosyasının içeriğini kopyalayıp SQL Editor'de çalıştır. Bu işlem gerekli tabloları ve güvenlik politikalarını (RLS) oluşturacaktır.

### 3. Ortam Değişkenlerini (`.env`) Ayarla

Proje ana dizininde bir `.env` dosyası oluştur ve kendi Supabase bilgilerini ekle:

```env
EXPO_PUBLIC_SUPABASE_URL=[https://senin-proje-id.supabase.co](https://senin-proje-id.supabase.co)
EXPO_PUBLIC_SUPABASE_ANON_KEY=senin-anon-veya-publishable-key-degerin
```

> **Güvenlik Notu:** `.env` dosyası API anahtarlarını içerdiği için `.gitignore` içine eklenmiştir ve GitHub'a gönderilmemelidir.

### 4. Uygulamayı Başlat

```bash
npx expo start
```

Terminalde çıkan QR kodu telefonundaki **Expo Go** uygulamasıyla okutarak veya Android Studio emülatörü üzerinden projeyi test edebilirsin.

---

## 📂 Proje Yapısı

- `screenshots/` – README içinde kullanılan uygulama ekran görüntüleri
- `schema.sql` – Supabase tablo ve politika tanımları
- `lib/` – Supabase istemci yapılandırması
- `components/` – Tekrar kullanılabilir arayüz bileşenleri
- `App.tsx` – Uygulama giriş noktası ve ekran akışı