
create or replace function public.shop_purchase_item(p_item_id text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  item public.shop_items%rowtype;
  qc_bal bigint;
  dc_bal bigint;
  admin_mode boolean;
  used_currency text;
  lvl int;
begin
  if uid is null then raise exception 'Login required'; end if;
  admin_mode := public.current_user_is_super_admin();
  select * into item from public.shop_items where id=p_item_id and is_active for update;
  if not found then raise exception 'Item is unavailable'; end if;
  if item.category='titles' then raise exception 'Titles are earned through achievements, not purchased'; end if;
  insert into public.user_wallets(user_id) values(uid) on conflict(user_id) do nothing;
  perform 1 from public.user_wallets where user_id=uid for update;
  if exists(select 1 from public.user_inventory where user_id=uid and item_id=p_item_id) then raise exception 'You already own this item'; end if;
  if item.stock_remaining is not null and item.stock_remaining<1 then raise exception 'Out of stock'; end if;
  if item.unlock_level is not null and not admin_mode then
    select coalesce(level,1) into lvl from public.learner_stats where user_id=uid;
    if coalesce(lvl,1)<item.unlock_level then raise exception 'Requires level %',item.unlock_level; end if;
  end if;
  used_currency := case when item.price_dc>0 then 'DC' else 'QC' end;
  select qc_balance,dc_balance into qc_bal,dc_bal from public.user_wallets where user_id=uid;
  if not admin_mode then
    if used_currency='DC' and dc_bal<item.price_dc then raise exception 'Not enough DC'; end if;
    if used_currency='QC' and qc_bal<item.price_qc then raise exception 'Not enough QC'; end if;
    if used_currency='DC' then
      update public.user_wallets set dc_balance=dc_balance-item.price_dc,updated_at=now() where user_id=uid returning qc_balance,dc_balance into qc_bal,dc_bal;
    else
      update public.user_wallets set qc_balance=qc_balance-item.price_qc,updated_at=now() where user_id=uid returning qc_balance,dc_balance into qc_bal,dc_bal;
    end if;
  end if;
  insert into public.user_inventory(user_id,item_id) values(uid,p_item_id);
  if p_item_id='bundle-01' then
    insert into public.user_inventory(user_id,item_id) values(uid,'avatar-pack-01'),(uid,'badge-01'),(uid,'boost-01') on conflict(user_id,item_id) do nothing;
  elsif p_item_id='bundle-02' then
    insert into public.user_inventory(user_id,item_id) values(uid,'avatar-pack-02'),(uid,'badge-02'),(uid,'theme-01') on conflict(user_id,item_id) do nothing;
  elsif p_item_id='bundle-03' then
    insert into public.user_inventory(user_id,item_id) values(uid,'frame-04'),(uid,'boost-02') on conflict(user_id,item_id) do nothing;
  elsif p_item_id='bundle-04' then
    insert into public.user_inventory(user_id,item_id) values(uid,'frame-05'),(uid,'effects-01'),(uid,'badge-04') on conflict(user_id,item_id) do nothing;
  elsif p_item_id='bundle-05' then
    insert into public.user_inventory(user_id,item_id) values(uid,'frame-06'),(uid,'effects-02'),(uid,'badge-05') on conflict(user_id,item_id) do nothing;
  end if;
  if not admin_mode then
    insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id)
    values(uid,used_currency,-(case when used_currency='DC' then item.price_dc else item.price_qc end),'shop_purchase',p_item_id);
  end if;
  if item.stock_remaining is not null then
    update public.shop_items set stock_remaining=stock_remaining-1,updated_at=now() where id=p_item_id;
  end if;
  return jsonb_build_object('success',true,'qc_balance',qc_bal,'dc_balance',dc_bal,'item_id',p_item_id,'currency',used_currency,'admin_unlimited',admin_mode);
end;
$$;

create or replace function public.shop_buy_chest(p_chest_id text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  chest public.shop_chests%rowtype;
  dc_bal bigint;
  admin_mode boolean;
  new_id bigint;
begin
  if uid is null then raise exception 'Login required'; end if;
  admin_mode := public.current_user_is_super_admin();
  select * into chest from public.shop_chests where id=p_chest_id and is_active for update;
  if not found then raise exception 'Chest is unavailable'; end if;
  insert into public.user_wallets(user_id) values(uid) on conflict(user_id) do nothing;
  select dc_balance into dc_bal from public.user_wallets where user_id=uid for update;
  if not admin_mode then
    if dc_bal<chest.price_dc then raise exception 'Not enough DC'; end if;
    update public.user_wallets set dc_balance=dc_balance-chest.price_dc,updated_at=now() where user_id=uid returning dc_balance into dc_bal;
    insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(uid,'DC',-chest.price_dc,'chest_purchase',chest.id);
  end if;
  insert into public.user_chests(user_id,chest_id) values(uid,chest.id) returning id into new_id;
  return jsonb_build_object('success',true,'user_chest_id',new_id,'dc_balance',dc_bal);
end;
$$;
