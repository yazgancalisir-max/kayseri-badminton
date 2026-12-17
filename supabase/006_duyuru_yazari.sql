-- Duyurularda yazan antrenörün adı ve fotoğrafı. Supabase > SQL Editor'de bir kez çalıştırın.
-- (Önce 005_antrenor_fotograflari.sql çalıştırılmış olmalı.)

-- 1) Duyuruyu yazan kişi: yeni duyurularda otomatik olarak giriş yapan antrenör olur.
alter table public.announcements
  add column if not exists author_id uuid references public.profiles on delete set null default auth.uid();

-- Eski duyurular: yazarı bilinmediği için ilk kayıt olan antrenöre atanır.
update public.announcements
set author_id = (select id from public.profiles where role = 'coach' order by created_at limit 1)
where author_id is null;

-- 2) Veliler antrenörlerin sadece adını ve fotoğrafını görebilsin (e-posta/telefon gizli kalır).
create or replace function public.coach_cards()
returns table (id uuid, full_name text, photo_path text)
language sql stable security definer set search_path = public as $$
  select id, full_name, photo_path from profiles
  where role = 'coach' and auth.uid() is not null;
$$;
grant execute on function public.coach_cards() to authenticated;

create or replace function public.is_coach_id(u text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id::text = u and role = 'coach');
$$;

-- 3) Antrenör fotoğrafları giriş yapmış herkes (veliler dahil) tarafından görülebilsin.
drop policy if exists "profil_foto_okuma" on storage.objects;
create policy "profil_foto_okuma" on storage.objects for select to authenticated
using (bucket_id = 'profile-photos' and (
  public.is_coach()
  or (storage.foldername(name))[1] = auth.uid()::text
  or public.is_coach_id((storage.foldername(name))[1])
));
