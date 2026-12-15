alter table public.profiles
  add column if not exists player_id uuid;

update public.profiles
set player_id = gen_random_uuid()
where player_id is null;

alter table public.profiles
  alter column player_id set default gen_random_uuid(),
  alter column player_id set not null;

create unique index if not exists profiles_player_id_uidx
  on public.profiles (player_id);

comment on column public.profiles.player_id is
  'Permanent public player identifier. Separate from the private auth user id.';

create or replace function public.keep_profile_player_id_immutable()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.player_id is distinct from old.player_id then
    raise exception 'Player ID is permanent and cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_player_id_immutable on public.profiles;
create trigger profiles_player_id_immutable
before update of player_id on public.profiles
for each row execute function public.keep_profile_player_id_immutable();
