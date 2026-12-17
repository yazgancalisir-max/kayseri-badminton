-- Faaliyet takvimi (Supabase > SQL Editor'de bir kez çalıştırın)
-- Giriş yapan herkes görür, sadece antrenörler ekler/düzenler.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind text not null default 'Müsabaka',   -- Müsabaka, Kamp, Toplantı, Sosyal, Tatil, Diğer
  start_day date,                          -- boşsa: tarihi açıklanacak
  end_day date,
  start_time time,                          -- isteğe bağlı başlama saati
  place text default '',
  note text default '',
  created_at timestamptz not null default now(),
  check (end_day >= start_day)
);

alter table public.events enable row level security;
drop policy if exists p_ev_sel on public.events;
create policy p_ev_sel on public.events for select using (auth.uid() is not null);
drop policy if exists p_ev_all on public.events;
create policy p_ev_all on public.events for all using (public.is_coach()) with check (public.is_coach());
grant select, insert, update, delete on public.events to authenticated;

-- 2027 federasyon taslak programından seçilen etkinlikler (TBF 2027 taslak faaliyet programı)
-- Tekrar çalıştırılırsa aynı etkinliği ikinci kez eklemez.
insert into public.events (title, kind, start_day, end_day, start_time, place, note, created_at)
select v.title, v.kind, v.s::date, v.e::date, v.t::time, v.place, v.note, '2026-12-17'
from (values
  ('Gelişim Ligine Terfi Müsabakaları', 'Müsabaka', '2027-01-27', '2027-01-30', '09:00', 'Samsun', 'Büyükler ve 15 yaş altı.'),
  ('17 Yaş Altı Türkiye Şampiyonası', 'Müsabaka', '2027-02-01', '2027-02-05', null, 'Samsun', 'U17'),
  ('Yıldızlar Kız-Erkek Türkiye Birinciliği (Okul Sporları)', 'Müsabaka', '2027-02-18', '2027-02-21', null, 'Hatay', 'Okul sporları, yıldızlar kategorisi.'),
  ('15 Yaş Altı Türkiye Şampiyonası', 'Müsabaka', '2027-04-07', '2027-04-11', null, 'Eskişehir', 'U15'),
  ('Küçükler Kız-Erkek Grup Müsabakaları (Okul Sporları)', 'Müsabaka', '2027-04-15', '2027-04-17', null, 'Kayseri (grup illerinden biri)', 'Okul sporları, küçükler kategorisi. Grup illeri: Zonguldak, Aydın, Samsun, Kayseri, Gümüşhane, Şanlıurfa, Muş.'),
  ('11 Yaş Altı Türkiye Şampiyonası', 'Müsabaka', '2027-04-21', '2027-04-25', null, 'Tokat', 'U11'),
  ('Küçükler Kız-Erkek Türkiye Birinciliği (Okul Sporları)', 'Müsabaka', '2027-05-28', '2027-05-31', null, 'Erzincan', 'Okul sporları, küçükler kategorisi.'),
  ('13 Yaş Altı Türkiye Şampiyonası', 'Müsabaka', '2027-06-09', '2027-06-13', null, 'Kayseri', 'U13. Ev sahibi biziz!'),
  ('NAVEK Ankara Youth Open 2027', 'Müsabaka', '2027-07-07', '2027-07-11', null, 'Ankara', 'U11, U13, U15 uluslararası turnuva. Bitiş tarihi taslakta net değil, kesinleşince güncellenecek.'),
  ('Ramazan Bayramı', 'Tatil', '2027-03-09', '2027-03-11', null, '', 'Bayram tatili.'),
  ('Gelişim Ligi 1. Etap', 'Müsabaka', '2027-04-02', '2027-04-04', null, 'Ankara', 'Terfi edersek. Süper Lig ve 1. Lig etaplarıyla birlikte.'),
  ('U13-U15 Bölgesel Gelişim Kampı (Karadeniz)', 'Kamp', '2027-06-28', '2027-07-02', null, 'Karadeniz bölgesi', 'Federasyon bölgesel gelişim kampı.'),
  ('Gelişim Ligi 2. Etap', 'Müsabaka', '2027-07-03', '2027-07-05', null, 'Ankara', 'Terfi edersek. Başlangıç tarihi taslakta okunmuyor, bitiş 5 Temmuz.'),
  ('U13-U15 Bölgesel Gelişim Kampı (Marmara)', 'Kamp', '2027-07-14', '2027-07-18', null, 'Marmara bölgesi', 'Başlangıç tarihi taslakta okunmuyor, bitiş 18 Temmuz.'),
  ('U13-U15 Bölgesel Gelişim Kampı (İç Anadolu)', 'Kamp', '2027-07-26', '2027-07-30', null, 'İç Anadolu bölgesi', 'Başlangıç tarihi taslakta okunmuyor, bitiş 30 Temmuz.'),
  ('U13-U15 Bölgesel Gelişim Kampı (Deprem Bölgesi)', 'Kamp', '2027-08-17', '2027-08-21', null, 'Deprem bölgesi', 'Bitiş tarihi taslakta okunmuyor, başlangıç 17 Ağustos.'),
  ('U13-U15 Bölgesel Gelişim Kampı (Doğu ve Güneydoğu)', 'Kamp', '2027-09-01', '2027-09-05', null, 'Doğu ve Güneydoğu bölgesi', 'Federasyon bölgesel gelişim kampı.'),
  ('U13-U15 Bölgesel Gelişim Kampı (Akdeniz)', 'Kamp', '2027-09-07', '2027-09-11', null, 'Akdeniz bölgesi', 'Federasyon bölgesel gelişim kampı.'),
  ('Gelişim Ligi 3. Etap', 'Müsabaka', '2027-11-05', '2027-11-07', null, 'Ankara', 'Terfi edersek.'),
  ('Gelişim Ligi 4. Etap', 'Müsabaka', '2027-11-30', '2027-12-03', null, 'Ankara', 'Terfi edersek.'),
  ('13th Li-Ning Zagreb Youth Open', 'Müsabaka', null, null, null, 'Zagreb, Hırvatistan', 'U11, U13, U15.'),
  ('Kawasaki Youth International Trenčín 2027', 'Müsabaka', null, null, null, 'Trenčín, Slovakya', 'U11, U13, U15.'),
  ('Bulgaria U11, U13, U15 International', 'Müsabaka', null, null, null, 'Svilengrad, Bulgaristan', 'U11, U13, U15.'),
  ('Adria Youth International', 'Müsabaka', null, null, null, 'Opatija, Hırvatistan', 'U11, U13, U15.'),
  ('Serbian Youth International - Novi Sad 2027', 'Müsabaka', null, null, null, 'Novi Sad, Sırbistan', 'U11, U13, U15.'),
  ('YONEX Estonian Youth International', 'Müsabaka', null, null, null, 'Tartu, Estonya', 'U11, U13, U15.'),
  ('Multi Alarm Youth International (EU15C seeding)', 'Müsabaka', null, null, null, 'Pécs, Macaristan', 'U15.'),
  ('VICTOR JOT U15 2027 (EU15C seeding)', 'Müsabaka', null, null, null, 'Edegem, Belçika', 'U15.'),
  ('YONEX International Festival 2027', 'Müsabaka', null, null, null, 'Białystok, Polonya', 'U15.'),
  ('11 Yaş Altı Balkan Şampiyonası', 'Müsabaka', null, null, null, '', 'U11.'),
  ('13 Yaş Altı Balkan Şampiyonası', 'Müsabaka', null, null, null, '', 'U13.'),
  ('15 Yaş Altı Balkan Şampiyonası', 'Müsabaka', null, null, null, '', 'U15.'),
  ('U13 Milli Takım Hazırlık Kampı (1 ve 2)', 'Kamp', null, null, null, '', 'Federasyon milli takım kampı.'),
  ('U15 Milli Takım Hazırlık Kampı (1 ve 2)', 'Kamp', null, null, null, '', 'Federasyon milli takım kampı.')
) as v(title, kind, s, e, t, place, note)
where not exists (select 1 from public.events x where x.title = v.title);
