
-- Public numeric Player IDs, protected rare-ID reserve, shop catalog, and paid nickname changes.
alter table public.profiles add column if not exists player_number text;

create table if not exists public.player_id_registry (
  player_number text primary key check (player_number ~ '^[0-9]{4,12}$'),
  owner_id uuid references public.profiles(id) on delete set null,
  is_admin_reserved boolean not null default false,
  is_shop_listed boolean not null default false,
  price_dc integer not null default 0 check (price_dc >= 0),
  created_at timestamptz not null default now(),
  assigned_at timestamptz
);

alter table public.player_id_registry enable row level security;
revoke all on public.player_id_registry from anon, authenticated;

create or replace function public.generate_player_number()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  loop
    candidate := floor(1000000000 + random() * 9000000000)::bigint::text;
    exit when not exists (
      select 1 from public.player_id_registry r where r.player_number = candidate
    ) and not exists (
      select 1 from public.profiles p where p.player_number = candidate
    );
  end loop;
  return candidate;
end;
$$;

create or replace function public.assign_initial_player_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.player_number is null or new.player_number = '' then
    new.player_number := public.generate_player_number();
  end if;
  return new;
end;
$$;

create or replace function public.register_initial_player_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_id_registry(player_number, owner_id, assigned_at)
  values (new.player_number, new.id, now())
  on conflict (player_number) do nothing;
  return new;
end;
$$;

do $$
declare
  p record;
  candidate text;
begin
  for p in select id from public.profiles where player_number is null or player_number = '' loop
    candidate := public.generate_player_number();
    update public.profiles set player_number = candidate where id = p.id;
    insert into public.player_id_registry(player_number, owner_id, assigned_at)
    values (candidate, p.id, now())
    on conflict (player_number) do nothing;
  end loop;
end;
$$;

alter table public.profiles alter column player_number set not null;
create unique index if not exists profiles_player_number_uidx on public.profiles(player_number);

drop trigger if exists profiles_assign_initial_player_number on public.profiles;
create trigger profiles_assign_initial_player_number
before insert on public.profiles
for each row execute function public.assign_initial_player_number();

drop trigger if exists profiles_register_initial_player_number on public.profiles;
create trigger profiles_register_initial_player_number
after insert on public.profiles
for each row execute function public.register_initial_player_number();

create or replace function public.guard_player_number_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.player_number is distinct from old.player_number
     and coalesce(current_setting('app.player_number_change', true), '') <> 'allowed' then
    raise exception 'Player ID is permanent; use the official ID change flow';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_player_number_immutable on public.profiles;
create trigger profiles_player_number_immutable
before update of player_number on public.profiles
for each row execute function public.guard_player_number_change();

-- Reserve 25 rare numeric IDs for Admin assignment only.
insert into public.player_id_registry(player_number, is_admin_reserved, is_shop_listed, price_dc)
values
 ('1111',true,false,0),('2222',true,false,0),('3333',true,false,0),('4444',true,false,0),('5555',true,false,0),
 ('6666',true,false,0),('7777',true,false,0),('8888',true,false,0),('9999',true,false,0),('0000',true,false,0),
 ('11111',true,false,0),('22222',true,false,0),('33333',true,false,0),('44444',true,false,0),('55555',true,false,0),
 ('66666',true,false,0),('77777',true,false,0),('88888',true,false,0),('99999',true,false,0),('00000',true,false,0),
 ('111111',true,false,0),('222222',true,false,0),('333333',true,false,0),('777777',true,false,0),('888888',true,false,0)
on conflict (player_number) do update
set is_admin_reserved = true, is_shop_listed = false, price_dc = 0;

-- Curated shop IDs: available only while unassigned; previous IDs remain permanently registered.
insert into public.player_id_registry(player_number, is_shop_listed, price_dc)
values
 ('1234567890',true,5000),('9876543210',true,5000),('1122334455',true,3000),('5566778899',true,3000),
 ('1212121212',true,2000),('1010101010',true,2000),('2020202020',true,2000),('9090909090',true,2000),
 ('1231231231',true,2500),('2468246824',true,2500),('1357913579',true,2500),('7654321098',true,3000),
 ('1000000000',true,4000),('2000000000',true,4000),('3000000000',true,4000),('5556667778',true,2500),
 ('1234500000',true,2000),('9876500000',true,2000),('1122112211',true,1800),('7788778877',true,1800)
on conflict (player_number) do nothing;

create or replace function public.list_shop_player_ids()
returns table(player_number text, price_dc integer)
language sql
stable
security definer
set search_path = ''
as $$
  select r.player_number, r.price_dc
  from public.player_id_registry r
  where r.is_shop_listed = true
    and r.is_admin_reserved = false
    and r.owner_id is null
  order by r.price_dc, r.player_number;
$$;

create or replace function public.shop_purchase_player_id(p_player_number text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  item public.player_id_registry%rowtype;
  balance bigint;
  old_number text;
begin
  if uid is null then raise exception 'Login required'; end if;
  select * into item
  from public.player_id_registry
  where player_number = p_player_number
    and is_shop_listed = true
    and is_admin_reserved = false
    and owner_id is null
  for update;
  if not found then raise exception 'This Player ID is unavailable'; end if;

  perform 1 from public.profiles where id = uid for update;
  if not found then raise exception 'Profile not found'; end if;
  select player_number into old_number from public.profiles where id = uid;

  insert into public.user_wallets(user_id) values(uid) on conflict(user_id) do nothing;
  select dc_balance into balance from public.user_wallets where user_id = uid for update;
  if coalesce(balance,0) < item.price_dc then raise exception 'Not enough DC'; end if;

  update public.user_wallets
  set dc_balance = dc_balance - item.price_dc, updated_at = now()
  where user_id = uid;

  insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id)
  values(uid,'DC',-item.price_dc,'shop_player_id_purchase',p_player_number);

  update public.player_id_registry
  set owner_id = uid, is_shop_listed = false, assigned_at = now()
  where player_number = p_player_number and owner_id is null;

  perform set_config('app.player_number_change','allowed',true);
  update public.profiles set player_number = p_player_number where id = uid;

  return jsonb_build_object('success',true,'player_number',p_player_number,'previous_player_number',old_number,'dc_spent',item.price_dc);
end;
$$;

create or replace function public.admin_assign_player_id(p_user_id uuid, p_player_number text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  item public.player_id_registry%rowtype;
  old_number text;
begin
  if uid is null or not exists(select 1 from public.admin_users a where a.user_id = uid) then
    raise exception 'Admin permission required';
  end if;
  select * into item from public.player_id_registry
  where player_number = p_player_number and is_admin_reserved = true
  for update;
  if not found then raise exception 'This ID is not in the Admin reserve'; end if;
  if item.owner_id is not null and item.owner_id <> p_user_id then
    raise exception 'This reserved ID has already been assigned';
  end if;
  perform 1 from public.profiles where id = p_user_id for update;
  if not found then raise exception 'Target profile not found'; end if;
  select player_number into old_number from public.profiles where id = p_user_id;
  update public.player_id_registry set owner_id=p_user_id, assigned_at=now(), is_shop_listed=false
  where player_number=p_player_number;
  perform set_config('app.player_number_change','allowed',true);
  update public.profiles set player_number=p_player_number where id=p_user_id;
  return jsonb_build_object('success',true,'player_number',p_player_number,'previous_player_number',old_number,'assigned_by',uid);
end;
$$;

revoke execute on function public.generate_player_number() from public, anon, authenticated;
revoke execute on function public.list_shop_player_ids() from public, anon;
revoke execute on function public.shop_purchase_player_id(text) from public, anon;
revoke execute on function public.admin_assign_player_id(uuid,text) from public, anon;
grant execute on function public.list_shop_player_ids() to authenticated;
grant execute on function public.shop_purchase_player_id(text) to authenticated;
grant execute on function public.admin_assign_player_id(uuid,text) to authenticated;

create unique index if not exists profiles_username_lower_uidx
on public.profiles (lower(username))
where username is not null;

create or replace function public.charge_nickname_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  balance bigint;
begin
  if lower(coalesce(new.username,'')) = lower(coalesce(old.username,'')) then
    return new;
  end if;
  if new.username is null or new.username !~ '^[a-z0-9_]{3,24}
    raise exception 'Nickname format is invalid';
  end if;
  if exists(select 1 from public.profiles p where lower(p.username)=lower(new.username) and p.id<>new.id) then
    raise exception 'Bu nickname band';
  end if;
  -- First nickname is free; later changes cost 100 DC.
  if old.username is null or old.username = '' then
    return new;
  end if;
  if uid is not null and uid = new.id then
    insert into public.user_wallets(user_id) values(uid) on conflict(user_id) do nothing;
    select dc_balance into balance from public.user_wallets where user_id=uid for update;
    if coalesce(balance,0) < 100 then raise exception 'Nickname change costs 100 DC'; end if;
    update public.user_wallets set dc_balance=dc_balance-100,updated_at=now() where user_id=uid;
    insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id)
    values(uid,'DC',-100,'nickname_change',new.username);
  elsif uid is not null then
    raise exception 'You cannot change another user nickname';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_charge_nickname_change on public.profiles;
create trigger profiles_charge_nickname_change
before update of username on public.profiles
for each row execute function public.charge_nickname_change();
 then
    raise exception 'Nickname format is invalid';
  end if;
  if exists(select 1 from public.profiles p where lower(p.username)=lower(new.username) and p.id<>new.id) then
    raise exception 'Bu nickname band';
  end if;
  if uid is not null and uid = new.id then
    insert into public.user_wallets(user_id) values(uid) on conflict(user_id) do nothing;
    select dc_balance into balance from public.user_wallets where user_id=uid for update;
    if coalesce(balance,0) < 100 then raise exception 'Nickname change costs 100 DC'; end if;
    update public.user_wallets set dc_balance=dc_balance-100,updated_at=now() where user_id=uid;
    insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id)
    values(uid,'DC',-100,'nickname_change',new.username);
  elsif uid is not null then
    raise exception 'You cannot change another user nickname';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_charge_nickname_change on public.profiles;
create trigger profiles_charge_nickname_change
before update of username on public.profiles
for each row execute function public.charge_nickname_change();
