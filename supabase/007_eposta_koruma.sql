-- Veliler profilindeki e-postayı değiştiremesin (eşleştirmede antrenörü yanıltmasın).
-- Supabase > SQL Editor'de bir kez çalıştırın. Tekrar çalıştırmak zarar vermez.
create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not is_coach() then
    raise exception 'Rol değiştirme yetkiniz yok';
  end if;
  -- auth.uid() boşsa işlem SQL Editor'den (yönetici) geliyordur.
  if new.email is distinct from old.email and auth.uid() is not null and not is_coach() then
    raise exception 'E-posta değiştirme yetkiniz yok';
  end if;
  return new;
end $$;
