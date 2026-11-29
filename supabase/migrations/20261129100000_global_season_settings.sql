-- Global season control: a single settings row shared by every user.
create table if not exists public.global_season_settings (
 id integer primary key check (id = 1),
 season text not null default 'winter' check (season in ('spring','summer','autumn','winter')),
 updated_at timestamptz not null default now()
);
insert into public.global_season_settings(id,season) values(1,'winter') on conflict(id) do nothing;
alter table public.global_season_settings enable row level security;
drop policy if exists "Season setting visible to signed-in users" on public.global_season_settings;
create policy "Season setting visible to signed-in users" on public.global_season_settings for select to authenticated using (true);
drop policy if exists "Admins manage season setting" on public.global_season_settings;
create policy "Admins manage season setting" on public.global_season_settings for all to authenticated using (public.current_user_is_admin()) with check (public.current_user_is_admin());
