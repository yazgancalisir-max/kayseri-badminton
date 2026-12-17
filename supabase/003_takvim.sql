-- Faaliyet takvimi (Supabase > SQL Editor'de bir kez çalıştırın)
-- Giriş yapan herkes görür, sadece antrenörler ekler/düzenler.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind text not null default 'Müsabaka',   -- Müsabaka, Kamp, Toplantı, Sosyal, Tatil, Diğer
  start_day date not null,
  end_day date not null,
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
select v.title, 'Müsabaka', v.s::date, v.e::date, v.t::time, v.place, v.note, '2026-12-17'
from (values
  ('Gelişim Ligine Terfi Müsabakaları', '2027-01-27', '2027-01-30', '09:00', 'Samsun', 'Büyükler ve 15 yaş altı.'),
  ('17 Yaş Altı Türkiye Şampiyonası', '2027-02-01', '2027-02-05', null, 'Samsun', 'U17'),
  ('Yıldızlar Kız-Erkek Türkiye Birinciliği (Okul Sporları)', '2027-02-18', '2027-02-21', null, 'Hatay', 'Okul sporları, yıldızlar kategorisi.'),
  ('15 Yaş Altı Türkiye Şampiyonası', '2027-04-07', '2027-04-11', null, 'Eskişehir', 'U15'),
  ('Küçükler Kız-Erkek Grup Müsabakaları (Okul Sporları)', '2027-04-15', '2027-04-17', null, 'Kayseri (grup illerinden biri)', 'Okul sporları, küçükler kategorisi. Grup illeri: Zonguldak, Aydın, Samsun, Kayseri, Gümüşhane, Şanlıurfa, Muş.'),
  ('11 Yaş Altı Türkiye Şampiyonası', '2027-04-21', '2027-04-25', null, 'Tokat', 'U11'),
  ('Küçükler Kız-Erkek Türkiye Birinciliği (Okul Sporları)', '2027-05-28', '2027-05-31', null, 'Erzincan', 'Okul sporları, küçükler kategorisi.'),
  ('13 Yaş Altı Türkiye Şampiyonası', '2027-06-09', '2027-06-13', null, 'Kayseri', 'U13. Ev sahibi biziz!'),
  ('NAVEK Ankara Youth Open 2027', '2027-07-07', '2027-07-11', null, 'Ankara', 'U11, U13, U15 uluslararası turnuva. Bitiş tarihi taslakta net değil, kesinleşince güncellenecek.')
) as v(title, s, e, t, place, note)
where not exists (select 1 from public.events x where x.title = v.title);
