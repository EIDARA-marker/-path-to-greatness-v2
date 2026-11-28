-- Shop wallet, catalog, inventory and secure purchase RPCs.
-- Applied to Supabase project path-to-greatness.
create table if not exists public.shop_items (
 id text primary key, category text not null, name text not null,
 description_uz text not null default '', price_qc integer not null check(price_qc>=0),
 image_url text, is_active boolean not null default true, is_limited boolean not null default false,
 stock_remaining integer check(stock_remaining is null or stock_remaining>=0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.user_wallets (
 user_id uuid primary key references auth.users(id) on delete cascade,
 qc_balance bigint not null default 0 check(qc_balance>=0),
 dc_balance bigint not null default 0 check(dc_balance>=0), updated_at timestamptz not null default now()
);
create table if not exists public.user_inventory (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 item_id text not null references public.shop_items(id) on delete restrict,
 quantity integer not null default 1 check(quantity>0), is_equipped boolean not null default false,
 purchased_at timestamptz not null default now(), unique(user_id,item_id)
);
create table if not exists public.wallet_transactions (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 currency text not null check(currency in ('QC','DC')), amount bigint not null check(amount<>0),
 reason text not null, reference_id text, created_at timestamptz not null default now()
);
alter table public.shop_items enable row level security;
alter table public.user_wallets enable row level security;
alter table public.user_inventory enable row level security;
alter table public.wallet_transactions enable row level security;
drop policy if exists "Active shop items readable" on public.shop_items;
create policy "Active shop items readable" on public.shop_items for select to authenticated using(is_active or private.is_admin((select auth.uid())));
drop policy if exists "Admins manage shop items" on public.shop_items;
create policy "Admins manage shop items" on public.shop_items for all to authenticated using(private.is_admin((select auth.uid()))) with check(private.is_admin((select auth.uid())));
drop policy if exists "Users read own wallet" on public.user_wallets;
create policy "Users read own wallet" on public.user_wallets for select to authenticated using(user_id=(select auth.uid()) or private.is_admin((select auth.uid())));
drop policy if exists "Users read own inventory" on public.user_inventory;
create policy "Users read own inventory" on public.user_inventory for select to authenticated using(user_id=(select auth.uid()) or private.is_admin((select auth.uid())));
drop policy if exists "Users read own wallet transactions" on public.wallet_transactions;
create policy "Users read own wallet transactions" on public.wallet_transactions for select to authenticated using(user_id=(select auth.uid()) or private.is_admin((select auth.uid())));
create or replace function public.shop_purchase_item(p_item_id text) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); item public.shop_items%rowtype; bal bigint;
begin
 if uid is null then raise exception 'Login required'; end if;
 select * into item from public.shop_items where id=p_item_id and is_active for update;
 if not found then raise exception 'Item is unavailable'; end if;
 insert into public.user_wallets(user_id) values(uid) on conflict(user_id) do nothing;
 perform 1 from public.user_wallets where user_id=uid for update;
 if exists(select 1 from public.user_inventory where user_id=uid and item_id=p_item_id) then raise exception 'You already own this item'; end if;
 if item.stock_remaining is not null and item.stock_remaining<1 then raise exception 'Out of stock'; end if;
 select qc_balance into bal from public.user_wallets where user_id=uid;
 if bal<item.price_qc then raise exception 'Not enough QC'; end if;
 update public.user_wallets set qc_balance=qc_balance-item.price_qc,updated_at=now() where user_id=uid returning qc_balance into bal;
 insert into public.user_inventory(user_id,item_id) values(uid,p_item_id);
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(uid,'QC',-item.price_qc,'shop_purchase',p_item_id);
 if item.stock_remaining is not null then update public.shop_items set stock_remaining=stock_remaining-1,updated_at=now() where id=p_item_id; end if;
 return jsonb_build_object('success',true,'qc_balance',bal,'item_id',p_item_id);
end; $$;
create or replace function public.shop_equip_item(p_item_id text) returns boolean language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cat text;
begin
 if uid is null then raise exception 'Login required'; end if;
 select category into cat from public.shop_items where id=p_item_id;
 if cat is null then raise exception 'Item not found'; end if;
 if not exists(select 1 from public.user_inventory where user_id=uid and item_id=p_item_id) then raise exception 'You do not own this item'; end if;
 update public.user_inventory inv set is_equipped=false from public.shop_items si where inv.user_id=uid and inv.is_equipped and si.id=inv.item_id and si.category=cat;
 update public.user_inventory set is_equipped=true where user_id=uid and item_id=p_item_id;
 return true;
end; $$;
create or replace function public.shop_admin_adjust_qc(p_user_id uuid,p_amount bigint,p_reason text) returns bigint language plpgsql security definer set search_path='' as $$
declare bal bigint;
begin
 if auth.uid() is null or not private.is_admin(auth.uid()) then raise exception 'Admin access required'; end if;
 if p_amount=0 or length(trim(coalesce(p_reason,'')))<3 then raise exception 'Invalid amount or reason'; end if;
 insert into public.user_wallets(user_id) values(p_user_id) on conflict(user_id) do nothing;
 update public.user_wallets set qc_balance=qc_balance+p_amount,updated_at=now() where user_id=p_user_id and qc_balance+p_amount>=0 returning qc_balance into bal;
 if bal is null then raise exception 'Invalid user or insufficient balance'; end if;
 insert into public.wallet_transactions(user_id,currency,amount,reason) values(p_user_id,'QC',p_amount,trim(p_reason));
 return bal;
end; $$;
create unique index if not exists wallet_daily_reward_once on public.wallet_transactions(user_id,reference_id) where reason='daily_reward';
create or replace function public.shop_claim_daily_qc() returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); day_key text:=to_char((now() at time zone 'utc')::date,'YYYY-MM-DD'); bal bigint;
begin
 if uid is null then raise exception 'Login required'; end if;
 insert into public.user_wallets(user_id) values(uid) on conflict(user_id) do nothing;
 if exists(select 1 from public.wallet_transactions where user_id=uid and reason='daily_reward' and reference_id=day_key) then
  select qc_balance into bal from public.user_wallets where user_id=uid;
  return jsonb_build_object('claimed',false,'qc_balance',bal,'reward',20);
 end if;
 update public.user_wallets set qc_balance=qc_balance+20,updated_at=now() where user_id=uid returning qc_balance into bal;
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(uid,'QC',20,'daily_reward',day_key);
 return jsonb_build_object('claimed',true,'qc_balance',bal,'reward',20);
end; $$;
create or replace function public.handle_shop_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.user_wallets(user_id) values(new.id) on conflict(user_id) do nothing; return new; end; $$;
drop trigger if exists on_auth_user_created_wallet on auth.users;
create trigger on_auth_user_created_wallet after insert on auth.users for each row execute function public.handle_shop_new_user();
revoke all on function public.shop_purchase_item(text) from public,anon;
revoke all on function public.shop_equip_item(text) from public,anon;
revoke all on function public.shop_admin_adjust_qc(uuid,bigint,text) from public,anon;
revoke all on function public.shop_claim_daily_qc() from public,anon;
grant execute on function public.shop_purchase_item(text),public.shop_equip_item(text),public.shop_admin_adjust_qc(uuid,bigint,text),public.shop_claim_daily_qc() to authenticated;
