-- Antrenör (kullanıcı) profil fotoğrafları. Supabase > SQL Editor'de bir kez çalıştırın.
-- Fotoğraflar gizli 'profile-photos' alanında durur; giriş yapmış antrenörler görür.
-- Her kullanıcı kendi fotoğrafını, antrenörler herkesinkini yükleyebilir.

alter table public.profiles add column if not exists photo_path text;

insert into storage.buckets (id, name, public)
values ('profile-photos', 'profile-photos', false)
on conflict (id) do nothing;

drop policy if exists "profil_foto_okuma" on storage.objects;
create policy "profil_foto_okuma" on storage.objects for select to authenticated
using (bucket_id = 'profile-photos' and (public.is_coach() or (storage.foldername(name))[1] = auth.uid()::text));

drop policy if exists "profil_foto_ekleme" on storage.objects;
create policy "profil_foto_ekleme" on storage.objects for insert to authenticated
with check (bucket_id = 'profile-photos' and (public.is_coach() or (storage.foldername(name))[1] = auth.uid()::text));

drop policy if exists "profil_foto_guncelleme" on storage.objects;
create policy "profil_foto_guncelleme" on storage.objects for update to authenticated
using (bucket_id = 'profile-photos' and (public.is_coach() or (storage.foldername(name))[1] = auth.uid()::text));

drop policy if exists "profil_foto_silme" on storage.objects;
create policy "profil_foto_silme" on storage.objects for delete to authenticated
using (bucket_id = 'profile-photos' and (public.is_coach() or (storage.foldername(name))[1] = auth.uid()::text));
