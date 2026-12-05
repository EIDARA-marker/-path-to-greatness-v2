-- Ensure seasonal shop bundles actually grant the cosmetics advertised in their descriptions.
create or replace function public.shop_purchase_item(p_item_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  uid uuid := auth.uid();
  item public.shop_items%rowtype;
  qc_bal bigint;
  dc_bal bigint;
  admin_mode boolean;
begin
  if uid is null then raise exception 'Login required'; end if;
  admin_mode := exists(select 1 from public.admin_users where user_id = uid);

  select * into item from public.shop_items
  where id = p_item_id and is_active for update;
  if not found then raise exception 'Item is unavailable'; end if;
  if item.category = 'titles' then
    raise exception 'Titles are earned through achievements, not purchased';
  end if;

  insert into public.user_wallets(user_id) values(uid) on conflict(user_id) do nothing;
  perform 1 from public.user_wallets where user_id = uid for update;

  if exists(select 1 from public.user_inventory where user_id=uid and item_id=p_item_id) then
    raise exception 'You already own this item';
  end if;
  if item.stock_remaining is not null and item.stock_remaining < 1 then
    raise exception 'Out of stock';
  end if;

  select qc_balance,dc_balance into qc_bal,dc_bal
  from public.user_wallets where user_id=uid;
  if not admin_mode and qc_bal < item.price_qc then raise exception 'Not enough QC'; end if;

  if not admin_mode then
    update public.user_wallets
    set qc_balance=qc_balance-item.price_qc,updated_at=now()
    where user_id=uid
    returning qc_balance,dc_balance into qc_bal,dc_bal;
  end if;

  insert into public.user_inventory(user_id,item_id) values(uid,p_item_id);

  if p_item_id='bundle-01' then
    insert into public.user_inventory(user_id,item_id)
    values(uid,'avatar-pack-01'),(uid,'badge-01'),(uid,'boost-01')
    on conflict(user_id,item_id) do nothing;
  elsif p_item_id='bundle-02' then
    insert into public.user_inventory(user_id,item_id)
    values(uid,'avatar-pack-02'),(uid,'badge-02'),(uid,'theme-01')
    on conflict(user_id,item_id) do nothing;
  elsif p_item_id='bundle-03' then
    insert into public.user_inventory(user_id,item_id)
    values(uid,'frame-04'),(uid,'boost-02')
    on conflict(user_id,item_id) do nothing;
  elsif p_item_id='bundle-04' then
    insert into public.user_inventory(user_id,item_id)
    values(uid,'frame-05'),(uid,'effects-01'),(uid,'badge-04')
    on conflict(user_id,item_id) do nothing;
  elsif p_item_id='bundle-05' then
    insert into public.user_inventory(user_id,item_id)
    values(uid,'frame-06'),(uid,'effects-02'),(uid,'badge-05')
    on conflict(user_id,item_id) do nothing;
  end if;

  if not admin_mode then
    insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id)
    values(uid,'QC',-item.price_qc,'shop_purchase',p_item_id);
  end if;

  if item.stock_remaining is not null then
    update public.shop_items set stock_remaining=stock_remaining-1,updated_at=now()
    where id=p_item_id;
  end if;

  return jsonb_build_object(
    'success',true,'qc_balance',qc_bal,'dc_balance',dc_bal,
    'item_id',p_item_id,'admin_unlimited',admin_mode
  );
end;
$function$;
revoke all on function public.shop_purchase_item(text) from public,anon;
grant execute on function public.shop_purchase_item(text) to authenticated;