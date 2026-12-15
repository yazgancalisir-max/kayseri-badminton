# Kayseri Badminton Kulübü Portalı

Antrenör ve velilerin ortak kullandığı web portalı.

**Antrenör:** sporcu kartları, yoklama, geri bildirim (1–5 puan ve yorum), sadece antrenörün gördüğü özel notlar, gelişim ölçümleri ve grafikler, turnuva sonuçları, duyurular, veli eşleştirme.

**Veli:** sadece kendi çocuğunun sayfası (geri bildirimler, ölçümler, devam durumu, turnuvalar), "antrenmana gelemeyecek" bildirimi, duyurular.

Gizlilik veritabanı kurallarıyla (Supabase Row Level Security) sağlanır: veli, eşleştirilmediği bir sporcunun hiçbir verisine ulaşamaz, özel notları hiç göremez.

## Kurulum

### 1. Supabase
1. Supabase projesinde **SQL Editor > New query** aç, `supabase/schema.sql` dosyasının tamamını yapıştır ve **Run** de. Ardından aynı şekilde `supabase/002_fotograflar.sql` dosyasını çalıştır (sporcu fotoğrafları için).
2. **Authentication > Sign In / Providers > Email** altında **Confirm email** seçeneğini kapat. (Supabase'in ücretsiz e-posta servisi saatte birkaç e-postayla sınırlı. Kapatınca veliler e-posta onayı beklemeden kaydolur.)
3. **Project Settings > API** sayfasından **Project URL** ve **anon public** anahtarını kopyala.

### 2. Vercel
1. vercel.com'da **Add New > Project** ile bu GitHub deposunu içe aktar.
2. **Environment Variables** kısmına şunları ekle:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public anahtar
3. **Deploy** de. Çıkan adres (ör. `kayseri-badminton.vercel.app`) portalın linkidir.
4. Supabase'de **Authentication > URL Configuration > Site URL** alanına bu adresi yaz (şifre sıfırlama bağlantıları için).

### 3. İlk giriş
- **Portala ilk kaydolan kişi otomatik olarak antrenör olur.** Bu yüzden linki velilerle paylaşmadan önce kendin "Hesabım yok, kaydol" ile kaydol.
- Sonra linki velilerle paylaş. Kaydolan veliler **Veliler** sekmesinde görünür, onları çocuklarıyla eşleştir.
- Telefonda tarayıcı menüsünden "Ana ekrana ekle" denince uygulama gibi açılır.

Başka bir kişiyi antrenör yapmak için Supabase SQL Editor'de:
```sql
update profiles set role = 'coach' where email = 'ornek@mail.com';
```

## Geliştirme
```bash
cp .env.example .env   # bilgileri doldur
npm install
npm run dev
```
