-- Antrenman grupları: Pastırma (ana takım / hedef grup) ve Mantı.
-- Supabase > SQL Editor'de bir kez çalıştırın. Tekrar çalıştırmak zarar vermez.
alter table public.athletes add column if not exists squad text;
alter table public.athletes drop constraint if exists athletes_squad_check;
alter table public.athletes add constraint athletes_squad_check check (squad in ('pastirma', 'manti'));
