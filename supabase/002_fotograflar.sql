-- Sporcu profil fotoğrafları (Supabase > SQL Editor'de bir kez çalıştırın)
-- Fotoğraflar gizli bir alanda durur: sadece antrenör ve o sporcunun velileri görebilir.

alter table public.athletes add column if not exists photo_path text;

insert into storage.buckets (id, name, public)
values ('athlete-photos', 'athlete-photos', false)
on conflict (id) do nothing;

drop policy if exists "foto_okuma" on storage.objects;
create policy "foto_okuma" on storage.objects for select to authenticated
using (
  bucket_id = 'athlete-photos' and (
    public.is_coach() or exists (
      select 1 from public.athlete_parents ap
      where ap.athlete_id::text = (storage.foldername(name))[1] and ap.parent_id = auth.uid()
    )
  )
);

drop policy if exists "foto_ekleme" on storage.objects;
create policy "foto_ekleme" on storage.objects for insert to authenticated
with check (bucket_id = 'athlete-photos' and public.is_coach());

drop policy if exists "foto_guncelleme" on storage.objects;
create policy "foto_guncelleme" on storage.objects for update to authenticated
using (bucket_id = 'athlete-photos' and public.is_coach());

drop policy if exists "foto_silme" on storage.objects;
create policy "foto_silme" on storage.objects for delete to authenticated
using (bucket_id = 'athlete-photos' and public.is_coach());
