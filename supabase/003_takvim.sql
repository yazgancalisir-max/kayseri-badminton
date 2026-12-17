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

-- İlk etkinlik
insert into public.events (title, kind, start_day, end_day, start_time, created_at)
select 'Gelişim Ligine Terfi Müsabakaları', 'Müsabaka', '2027-01-27', '2027-01-30', '09:00', '2026-12-17'
where not exists (select 1 from public.events where title = 'Gelişim Ligine Terfi Müsabakaları');
