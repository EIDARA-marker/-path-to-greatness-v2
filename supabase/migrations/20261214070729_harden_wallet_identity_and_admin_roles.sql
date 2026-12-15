-- LVLUP wallet, identity, shop and admin hardening
create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username))
  where username is not null and btrim(username) <> '';

create unique index if not exists profiles_player_number_unique
  on public.profiles (player_number)
  where player_number is not null and btrim(player_number) <> '';

create or replace function public.current_user_is_super_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='super_admin')
      or exists (select 1 from public.admin_users a where a.user_id=(select auth.uid()));
$$;

create or replace function public.current_user_is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.current_user_is_super_admin()
      or exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','moderator'));
$$;

revoke all on function public.current_user_is_super_admin() from public, anon;
grant execute on function public.current_user_is_super_admin() to authenticated;
revoke all on function public.current_user_is_admin() from public, anon;
grant execute on function public.current_user_is_admin() to authenticated;

revoke update on table public.profiles from authenticated;
grant update (username, display_name, bio, avatar_url, city, school) on table public.profiles to authenticated;

revoke insert, update, delete on table public.user_wallets from authenticated;
revoke insert, update, delete on table public.wallet_transactions from authenticated;
revoke insert, update, delete on table public.user_inventory from authenticated;

create or replace function public.assign_initial_player_number()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is not null or new.player_number is null or new.player_number = '' then
    new.player_number := public.generate_player_number();
  end if;
  return new;
end;
$$;

create or replace function public.shop_equip_item(p_item_id text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); cat text;
begin
  if uid is null then raise exception 'Login required'; end if;
  select category into cat from public.shop_items where id=p_item_id and is_active=true;
  if cat is null then raise exception 'Item not found or unavailable'; end if;
  if not exists(select 1 from public.user_inventory where user_id=uid and item_id=p_item_id and quantity>0) then
    raise exception 'You do not own this item';
  end if;
  update public.user_inventory inv set is_equipped=false
    from public.shop_items si
    where inv.user_id=uid and inv.is_equipped and si.id=inv.item_id and si.category=cat;
  update public.user_inventory set is_equipped=true where user_id=uid and item_id=p_item_id;
  insert into public.profiles(id) values(uid) on conflict(id) do nothing;
  update public.profiles set
    equipped_avatar_id=case when cat='avatars' then p_item_id else equipped_avatar_id end,
    equipped_frame_id=case when cat='frames' then p_item_id else equipped_frame_id end,
    equipped_rect_frame_id=case when cat='rect_frames' then p_item_id else equipped_rect_frame_id end,
    equipped_theme_id=case when cat='profile_themes' then p_item_id else equipped_theme_id end,
    equipped_banner_id=case when cat='banners' then p_item_id else equipped_banner_id end,
    equipped_badge_id=case when cat='badges' then p_item_id else equipped_badge_id end,
    equipped_title_id=case when cat='titles' then p_item_id else equipped_title_id end,
    equipped_effect_id=case when cat='effects' then p_item_id else equipped_effect_id end,
    equipped_name_style_id=case when cat='name_styles' then p_item_id else equipped_name_style_id end,
    avatar_url=case when cat='avatars' then null else avatar_url end,
    updated_at=now()
  where id=uid;
  return true;
end;
$$;

create or replace function public.admin_grant_user_v2(
  p_user_id uuid, p_plan text default null, p_plan_days integer default 30,
  p_qc bigint default 0, p_dc bigint default 0, p_xp bigint default 0,
  p_role text default null, p_reason text default null
)
returns jsonb language plpgsql security definer set search_path = ''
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
  if v_role is not null and v_role not in ('user','admin','moderator','super_admin') then raise exception 'Notogri rol: %',v_role; end if;
  if v_role='user' and exists(select 1 from public.admin_users where user_id=p_user_id) then
    raise exception 'Asosiy Super Admin huquqini bu paneldan olib bo‘lmaydi';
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
  elsif v_role in ('admin','moderator','super_admin') then
    insert into public.user_roles(user_id,role) values(p_user_id,v_role) on conflict(user_id,role) do nothing;
  end if;
  return jsonb_build_object('ok',true,'user_id',p_user_id,'plan',v_plan,'qc',coalesce(p_qc,0),'dc',coalesce(p_dc,0),'xp',coalesce(p_xp,0),'role',v_role);
end;
$$;
revoke all on function public.admin_grant_user_v2(uuid,text,integer,bigint,bigint,bigint,text,text) from public, anon;
grant execute on function public.admin_grant_user_v2(uuid,text,integer,bigint,bigint,bigint,text,text) to authenticated;
revoke all on function public.admin_grant_user(uuid,text,integer,bigint,bigint,text,text) from public, anon, authenticated;

create or replace function public.admin_assign_player_id(p_user_id uuid,p_player_number text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare uid uuid:=auth.uid(); item public.player_id_registry%rowtype; old_number text;
begin
  if uid is null or not public.current_user_is_super_admin() then raise exception 'Super Admin permission required'; end if;
  select * into item from public.player_id_registry where player_number=p_player_number and is_admin_reserved=true for update;
  if not found then raise exception 'This ID is not in the Admin reserve'; end if;
  if item.owner_id is not null and item.owner_id<>p_user_id then raise exception 'This reserved ID has already been assigned'; end if;
  perform 1 from public.profiles where id=p_user_id for update;
  if not found then raise exception 'Target profile not found'; end if;
  select player_number into old_number from public.profiles where id=p_user_id;
  update public.player_id_registry set owner_id=p_user_id,assigned_at=now(),is_shop_listed=false where player_number=p_player_number;
  perform set_config('app.player_number_change','allowed',true);
  update public.profiles set player_number=p_player_number where id=p_user_id;
  return jsonb_build_object('success',true,'player_number',p_player_number,'previous_player_number',old_number,'assigned_by',uid);
end;
$$;

create or replace function public.list_admin_reserved_player_ids()
returns table(player_number text,assigned_to uuid)
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid:=auth.uid();
begin
  if uid is null or not public.current_user_is_super_admin() then raise exception 'Super Admin permission required'; end if;
  return query select r.player_number,r.owner_id from public.player_id_registry r
    where r.is_admin_reserved=true order by length(r.player_number),r.player_number;
end;
$$;
revoke all on function public.admin_assign_player_id(uuid,text) from public, anon;
grant execute on function public.admin_assign_player_id(uuid,text) to authenticated;
revoke all on function public.list_admin_reserved_player_ids() from public, anon;
grant execute on function public.list_admin_reserved_player_ids() to authenticated;
