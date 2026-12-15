
create or replace function public.admin_grant_user_v2(
  p_user_id uuid,
  p_plan text default null,
  p_plan_days integer default 30,
  p_qc bigint default 0,
  p_dc bigint default 0,
  p_xp bigint default 0,
  p_role text default null,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_super boolean := public.current_user_is_super_admin();
  v_plan text := nullif(trim(coalesce(p_plan,'')), '');
  v_role text := nullif(trim(coalesce(p_role,'')), '');
  v_reason text := coalesce(nullif(trim(p_reason),''),'Admin mukofoti');
  new_dc bigint;
begin
  if actor is null or not public.current_user_is_admin() then raise exception 'Admin access required'; end if;
  if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'Foydalanuvchi topilmadi'; end if;
  if coalesce(p_dc,0)<>0 and not actor_super then raise exception 'DC mukofotini faqat Super Admin bera oladi'; end if;
  if v_role is not null and not actor_super then raise exception 'Admin rollarini faqat Super Admin boshqaradi'; end if;
  if v_role is not null and v_role not in ('user','admin','moderator') then raise exception 'Notogri rol: %',v_role; end if;
  if v_role='user' and (
    exists(select 1 from public.admin_users where user_id=p_user_id)
    or exists(select 1 from public.user_roles where user_id=p_user_id and role='super_admin')
  ) then
    raise exception 'Super Admin huquqini bu paneldan olib bo‘lmaydi';
  end if;

  if v_plan is not null then
    if v_plan='free' then delete from public.subscriptions where user_id=p_user_id;
    elsif v_plan='pro' then
      insert into public.subscriptions(user_id,plan,expires_at,granted_by,note,updated_at)
      values(p_user_id,'pro',case when coalesce(p_plan_days,0)>0 then now()+make_interval(days=>p_plan_days) else null end,actor,v_reason,now())
      on conflict(user_id) do update set plan='pro',expires_at=excluded.expires_at,granted_by=actor,note=excluded.note,updated_at=now();
    else raise exception 'Notogri plan: %',v_plan;
    end if;
  end if;

  if coalesce(p_qc,0)<>0 or coalesce(p_xp,0)<>0 then
    perform public.ptg_grant(p_user_id,coalesce(p_qc,0),coalesce(p_xp,0),v_reason);
  end if;
  if coalesce(p_dc,0)<>0 then
    insert into public.user_wallets(user_id) values(p_user_id) on conflict(user_id) do nothing;
    update public.user_wallets set dc_balance=dc_balance+p_dc,updated_at=now()
      where user_id=p_user_id and dc_balance+p_dc>=0 returning dc_balance into new_dc;
    if new_dc is null then raise exception 'DC balansi manfiy bo‘lishi mumkin emas'; end if;
    insert into public.wallet_transactions(user_id,currency,amount,reason) values(p_user_id,'DC',p_dc,v_reason);
  end if;
  if v_role='user' then delete from public.user_roles where user_id=p_user_id;
  elsif v_role in ('admin','moderator') then
    insert into public.user_roles(user_id,role) values(p_user_id,v_role) on conflict(user_id,role) do nothing;
  end if;
  return jsonb_build_object('ok',true,'user_id',p_user_id,'plan',v_plan,'qc',coalesce(p_qc,0),'dc',coalesce(p_dc,0),'xp',coalesce(p_xp,0),'role',v_role);
end;
$$;
