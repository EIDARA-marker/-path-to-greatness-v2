-- Musobaqalar jadvali (Admin panel → "Musobaqalar" bo'limi shu jadvalga yozadi).
-- Supabase → SQL Editor'da bir marta ishga tushiring. Xavfsiz: mavjud bo'lsa qayta yaratmaydi.

create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  competition_type text not null default 'mixed'
    check (competition_type in ('battle','vocabulary','grammar','reading','speaking','writing','mixed')),
  status text not null default 'draft'
    check (status in ('draft','published','finished','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists competitions_status_idx on public.competitions(status, starts_at);

alter table public.competitions enable row level security;

drop policy if exists "Published competitions readable" on public.competitions;
create policy "Published competitions readable" on public.competitions
  for select to authenticated
  using (status in ('published','finished') or public.current_user_is_admin());

drop policy if exists "Admins manage competitions" on public.competitions;
create policy "Admins manage competitions" on public.competitions
  for all to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

-- Tekshirish
select id, title, competition_type, status, starts_at, ends_at
from public.competitions
order by created_at desc
limit 20;
