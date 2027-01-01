-- Kayseri Badminton Kulübü Portalı - veritabanı şeması
-- Supabase > SQL Editor içine yapıştırıp bir kez çalıştırın.

-- ============ TABLOLAR ============

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text not null default '',
  phone text default '',
  role text not null default 'parent' check (role in ('coach', 'parent')),
  photo_path text, -- antrenör fotoğrafı (005_antrenor_fotograflari.sql)
  created_at timestamptz not null default now()
);

create table if not exists public.athletes (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  birth_year int,
  category text default '',
  hand text default 'Sağ' check (hand in ('Sağ', 'Sol')),
  school text default '',
  health_notes text default '',
  active boolean not null default true,
  photo_path text,
  squad text check (squad in ('pastirma', 'manti')), -- antrenman grubu (004_gruplar.sql)
  created_at timestamptz not null default now()
);

create table if not exists public.athlete_parents (
  athlete_id uuid references public.athletes on delete cascade,
  parent_id uuid references public.profiles on delete cascade,
  primary key (athlete_id, parent_id)
);

-- Sadece antrenörün görebildiği notlar
create table if not exists public.coach_notes (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- Veliye görünen geri bildirimler (1-5 puan)
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes on delete cascade,
  technique int check (technique between 1 and 5),
  tactics int check (tactics between 1 and 5),
  fitness int check (fitness between 1 and 5),
  attitude int check (attitude between 1 and 5),
  comment text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.tests (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  unit text default '',
  higher_is_better boolean not null default true,
  sort int not null default 0
);

create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes on delete cascade,
  test_id uuid not null references public.tests on delete cascade,
  value numeric not null,
  measured_on date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes on delete cascade,
  name text not null,
  held_on date,
  category text default '',
  result text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  athlete_id uuid not null references public.athletes on delete cascade,
  day date not null,
  status text not null check (status in ('geldi', 'gelmedi', 'izinli')),
  primary key (athlete_id, day)
);

create table if not exists public.absence_reports (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes on delete cascade,
  parent_id uuid not null references public.profiles on delete cascade default auth.uid(),
  day date not null,
  reason text not null default 'Diğer',
  note text default '',
  seen boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text default '',
  author_id uuid references public.profiles on delete set null default auth.uid(), -- yazan antrenör (006_duyuru_yazari.sql)
  created_at timestamptz not null default now()
);

-- ============ YARDIMCI FONKSİYONLAR ============

create or replace function public.is_coach() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'coach');
$$;

create or replace function public.is_my_child(a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from athlete_parents where athlete_id = a and parent_id = auth.uid());
$$;

-- Yeni kayıt olan herkes için profil oluştur (varsayılan: veli).
-- Hiç antrenör yoksa ilk kayıt olan kişi antrenör olur.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, phone, role)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    case when exists (select 1 from profiles where role = 'coach') then 'parent' else 'coach' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Veliler kendi rollerini ve profildeki e-postayı değiştiremesin
create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not is_coach() then
    raise exception 'Rol değiştirme yetkiniz yok';
  end if;
  -- auth.uid() boşsa işlem SQL Editor'den (yönetici) geliyordur. (007_eposta_koruma.sql)
  if new.email is distinct from old.email and auth.uid() is not null and not is_coach() then
    raise exception 'E-posta değiştirme yetkiniz yok';
  end if;
  return new;
end $$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_role();

-- ============ GİZLİLİK KURALLARI (RLS) ============

alter table public.profiles enable row level security;
alter table public.athletes enable row level security;
alter table public.athlete_parents enable row level security;
alter table public.coach_notes enable row level security;
alter table public.feedback enable row level security;
alter table public.tests enable row level security;
alter table public.measurements enable row level security;
alter table public.tournaments enable row level security;
alter table public.attendance enable row level security;
alter table public.absence_reports enable row level security;
alter table public.announcements enable row level security;

-- profiles: herkes kendini, antrenör herkesi görür
drop policy if exists p_profiles_sel on public.profiles;
create policy p_profiles_sel on public.profiles for select using (id = auth.uid() or is_coach());
drop policy if exists p_profiles_upd on public.profiles;
create policy p_profiles_upd on public.profiles for update using (id = auth.uid() or is_coach());

-- athletes: antrenör hepsini, veli sadece kendi çocuğunu
drop policy if exists p_ath_sel on public.athletes;
create policy p_ath_sel on public.athletes for select using (is_coach() or is_my_child(id));
drop policy if exists p_ath_all on public.athletes;
create policy p_ath_all on public.athletes for all using (is_coach()) with check (is_coach());

drop policy if exists p_ap_sel on public.athlete_parents;
create policy p_ap_sel on public.athlete_parents for select using (is_coach() or parent_id = auth.uid());
drop policy if exists p_ap_all on public.athlete_parents;
create policy p_ap_all on public.athlete_parents for all using (is_coach()) with check (is_coach());

-- coach_notes: sadece antrenör
drop policy if exists p_cn_all on public.coach_notes;
create policy p_cn_all on public.coach_notes for all using (is_coach()) with check (is_coach());

-- veliye açık, antrenörün yazdığı tablolar
do $$
declare t text;
begin
  foreach t in array array['feedback', 'measurements', 'tournaments', 'attendance'] loop
    execute format('drop policy if exists p_%1$s_sel on public.%1$s', t);
    execute format('create policy p_%1$s_sel on public.%1$s for select using (is_coach() or is_my_child(athlete_id))', t);
    execute format('drop policy if exists p_%1$s_all on public.%1$s', t);
    execute format('create policy p_%1$s_all on public.%1$s for all using (is_coach()) with check (is_coach())', t);
  end loop;
end $$;

-- tests ve announcements: giriş yapan herkes okur, antrenör yazar
drop policy if exists p_tests_sel on public.tests;
create policy p_tests_sel on public.tests for select using (auth.uid() is not null);
drop policy if exists p_tests_all on public.tests;
create policy p_tests_all on public.tests for all using (is_coach()) with check (is_coach());

drop policy if exists p_ann_sel on public.announcements;
create policy p_ann_sel on public.announcements for select using (auth.uid() is not null);
drop policy if exists p_ann_all on public.announcements;
create policy p_ann_all on public.announcements for all using (is_coach()) with check (is_coach());

-- absence_reports: veli kendi çocuğu için yazar ve kendi bildirimlerini görür
drop policy if exists p_ar_sel on public.absence_reports;
create policy p_ar_sel on public.absence_reports for select using (is_coach() or parent_id = auth.uid());
drop policy if exists p_ar_ins on public.absence_reports;
create policy p_ar_ins on public.absence_reports for insert
  with check (is_coach() or (parent_id = auth.uid() and is_my_child(athlete_id) and seen = false));
drop policy if exists p_ar_del on public.absence_reports;
create policy p_ar_del on public.absence_reports for delete
  using (is_coach() or (parent_id = auth.uid() and seen = false));
drop policy if exists p_ar_upd on public.absence_reports;
create policy p_ar_upd on public.absence_reports for update using (is_coach()) with check (is_coach());

-- ============ BAŞLANGIÇ TEST LİSTESİ ============
insert into public.tests (name, unit, higher_is_better, sort) values
  ('Boy', 'cm', true, 1),
  ('Kilo', 'kg', true, 2),
  ('20 m sürat', 'sn', false, 3),
  ('Mekik (30 sn)', 'adet', true, 4),
  ('Dikey sıçrama', 'cm', true, 5),
  ('Shuttle run', 'sn', false, 6)
on conflict (name) do nothing;

-- ============ YETKİLER ============
-- Yeni Supabase projeleri public tablolarına otomatik yetki vermiyor.
-- Satır bazlı gizlilik yukarıdaki RLS kurallarıyla sağlanıyor.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;
