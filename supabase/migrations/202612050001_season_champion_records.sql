-- QuestHubE: permanent, admin-verified seasonal champion history.
create table if not exists public.season_champion_records (
  id uuid primary key default gen_random_uuid(),
  season_id text not null,
  season_code text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  username_snapshot text not null,
  rating_scope text not null default 'overall',
  final_rating integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  champion_title text not null default 'Season Champion',
  frame_item_id text,
  created_at timestamptz not null default now(),
  constraint season_champion_records_unique unique (season_id,user_id,rating_scope)
);
create index if not exists season_champion_records_created_idx
  on public.season_champion_records (created_at desc);
alter table public.season_champion_records enable row level security;
drop policy if exists "Champion history is readable by signed-in users" on public.season_champion_records;
create policy "Champion history is readable by signed-in users"
  on public.season_champion_records for select to authenticated using (true);
drop policy if exists "Only admins manage champion history" on public.season_champion_records;
create policy "Only admins manage champion history"
  on public.season_champion_records for all to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());
grant select,insert,update,delete on public.season_champion_records to authenticated;
