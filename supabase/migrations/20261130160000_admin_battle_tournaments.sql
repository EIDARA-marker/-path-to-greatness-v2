-- Admin-managed Battle tournaments. Users can join, but cannot create or edit competitions.
create table if not exists public.battle_tournaments (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 3 and 120),
  description text not null default '',
  mode text not null check (mode in ('vocabulary','grammar','mixed')),
  starts_at timestamptz not null,
  registration_opens_at timestamptz not null,
  registration_closes_at timestamptz not null,
  max_participants integer not null default 64 check (max_participants between 2 and 500),
  status text not null default 'draft' check (status in ('draft','published','registration_closed','in_progress','completed','cancelled')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (registration_opens_at <= registration_closes_at),
  check (registration_closes_at <= starts_at)
);
create index if not exists battle_tournaments_public_idx
  on public.battle_tournaments(status, starts_at);

create table if not exists public.battle_tournament_participants (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.battle_tournaments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique(tournament_id,user_id)
);
create index if not exists battle_tournament_participants_user_idx
  on public.battle_tournament_participants(user_id,joined_at desc);

alter table public.battle_tournaments enable row level security;
alter table public.battle_tournament_participants enable row level security;
drop policy if exists "Users read published tournaments" on public.battle_tournaments;
create policy "Users read published tournaments" on public.battle_tournaments
  for select to authenticated
  using (status <> 'draft' or private.is_admin((select auth.uid())));
drop policy if exists "Admins manage tournaments" on public.battle_tournaments;
create policy "Admins manage tournaments" on public.battle_tournaments
  for all to authenticated
  using (private.is_admin((select auth.uid())))
  with check (private.is_admin((select auth.uid())));
drop policy if exists "Users read own tournament entries" on public.battle_tournament_participants;
create policy "Users read own tournament entries" on public.battle_tournament_participants
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin((select auth.uid())));

grant select, insert, update, delete on public.battle_tournaments to authenticated;
grant select on public.battle_tournament_participants to authenticated;
revoke insert, update, delete on public.battle_tournament_participants from anon, authenticated;
grant all on public.battle_tournaments, public.battle_tournament_participants to service_role;

create or replace function public.battle_tournament_join(p_tournament_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  t public.battle_tournaments%rowtype;
  joined_rows integer;
  participant_count integer;
begin
  if uid is null then raise exception 'Sign in required'; end if;
  select * into t from public.battle_tournaments
  where id=p_tournament_id for update;
  if not found then raise exception 'Tournament not found'; end if;
  if t.status <> 'published' then raise exception 'Registration is not open'; end if;
  if now() < t.registration_opens_at or now() > t.registration_closes_at then
    raise exception 'Registration is outside the allowed period';
  end if;
  select count(*) into participant_count
  from public.battle_tournament_participants where tournament_id=t.id;
  if participant_count >= t.max_participants then raise exception 'Tournament is full'; end if;
  insert into public.battle_tournament_participants(tournament_id,user_id)
  values(t.id,uid) on conflict(tournament_id,user_id) do nothing;
  get diagnostics joined_rows = row_count;
  return jsonb_build_object('joined',joined_rows>0,'participant_count',participant_count+joined_rows);
end;
$$;
revoke all on function public.battle_tournament_join(uuid) from public, anon;
grant execute on function public.battle_tournament_join(uuid) to authenticated;

create or replace function public.battle_tournament_leave(p_tournament_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  t public.battle_tournaments%rowtype;
begin
  if uid is null then raise exception 'Sign in required'; end if;
  select * into t from public.battle_tournaments where id=p_tournament_id;
  if not found then raise exception 'Tournament not found'; end if;
  if t.status <> 'published' or now() > t.registration_closes_at then
    raise exception 'Leaving registration is closed';
  end if;
  delete from public.battle_tournament_participants
  where tournament_id=t.id and user_id=uid;
  return found;
end;
$$;
revoke all on function public.battle_tournament_leave(uuid) from public, anon;
grant execute on function public.battle_tournament_leave(uuid) to authenticated;
