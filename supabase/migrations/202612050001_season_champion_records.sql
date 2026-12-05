-- QuestHubE: permanent, admin-verified seasonal champion history.
create table if not exists public.season_champion_records (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.battle_seasons(id) on delete restrict,
  season_code text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  username_snapshot text not null,
  rating_scope text not null default 'overall',
  final_rating integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  champion_title text not null default 'Season Champion',
  frame_item_id text references public.shop_items(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint season_champion_records_unique unique (season_id,user_id,rating_scope)
);
create index if not exists season_champion_records_created_idx
  on public.season_champion_records (created_at desc);
alter table public.season_champion_records enable row level security;
revoke all on table public.season_champion_records from anon, authenticated;
grant select,insert,update,delete on table public.season_champion_records to authenticated;
drop policy if exists "Champion history is readable by signed-in users" on public.season_champion_records;
create policy "Champion history is readable by signed-in users"
  on public.season_champion_records for select to authenticated using (true);
drop policy if exists "Admins can publish champion records" on public.season_champion_records;
create policy "Admins can publish champion records"
  on public.season_champion_records for insert to authenticated
  with check ((select public.current_user_is_admin()));
drop policy if exists "Admins can update champion records" on public.season_champion_records;
create policy "Admins can update champion records"
  on public.season_champion_records for update to authenticated
  using ((select public.current_user_is_admin()))
  with check ((select public.current_user_is_admin()));
drop policy if exists "Admins can delete champion records" on public.season_champion_records;
create policy "Admins can delete champion records"
  on public.season_champion_records for delete to authenticated
  using ((select public.current_user_is_admin()));

-- If an administrator assigns a valid frame to a champion, put it in that
-- player's inventory. The player can then equip it through the normal Shop flow.
create or replace function private.grant_champion_frame()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.frame_item_id is not null then
    if not exists (
      select 1 from public.shop_items
      where id = new.frame_item_id and category = 'frames' and is_active = true
    ) then
      raise exception 'Champion frame must reference an active frames item';
    end if;
    insert into public.user_inventory(user_id,item_id,quantity,is_equipped)
    select new.user_id,new.frame_item_id,1,false
    where not exists (
      select 1 from public.user_inventory
      where user_id = new.user_id and item_id = new.frame_item_id
    );
  end if;
  return new;
end;
$function$;
revoke all on function private.grant_champion_frame() from public, anon, authenticated;
drop trigger if exists grant_champion_frame_after_publish on public.season_champion_records;
create trigger grant_champion_frame_after_publish
  after insert or update of frame_item_id on public.season_champion_records
  for each row execute function private.grant_champion_frame();
