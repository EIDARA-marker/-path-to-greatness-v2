-- 1) XP earned from lessons, battles, reading and submissions must reach the
--    learner profile (learner_stats) as well as the seasonal Quest Pass total.
--    Before this, learner_stats.xp never changed, so level, global XP ranking
--    and the English Passport stayed at zero forever.
create or replace function private.add_quest_pass_xp(p_user_id uuid, p_season_id uuid, p_amount integer)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_amount<=0 then return; end if;

  insert into public.quest_pass_progress as q(season_id,user_id,pass_xp)
  values(p_season_id,p_user_id,p_amount)
  on conflict(season_id,user_id) do update
  set pass_xp=q.pass_xp+excluded.pass_xp, updated_at=now();

  insert into public.learner_stats as s(user_id,xp,level)
  values(p_user_id,p_amount,greatest(1,(p_amount/100)+1))
  on conflict(user_id) do update
  set xp=s.xp+excluded.xp,
      level=greatest(1,((s.xp+excluded.xp)/100)+1),
      updated_at=now();
end; $$;

-- 2) Equipping a bought item must also show up on the player profile and card.
--    shop_equip_item only flipped user_inventory.is_equipped, while Profile and
--    Cards read profiles.equipped_*_id, so purchases were invisible.
create or replace function public.shop_equip_item(p_item_id text)
returns boolean language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cat text;
begin
  if uid is null then raise exception 'Login required'; end if;
  select category into cat from public.shop_items where id=p_item_id;
  if cat is null then raise exception 'Item not found'; end if;
  if not exists(select 1 from public.user_inventory where user_id=uid and item_id=p_item_id) then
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
    equipped_theme_id=case when cat='profile_themes' then p_item_id else equipped_theme_id end,
    equipped_badge_id=case when cat='badges' then p_item_id else equipped_badge_id end,
    equipped_title_id=case when cat='titles' then p_item_id else equipped_title_id end,
    equipped_effect_id=case when cat='effects' then p_item_id else equipped_effect_id end,
    updated_at=now()
  where id=uid;

  return true;
end; $$;

revoke all on function public.shop_equip_item(text) from public,anon;
grant execute on function public.shop_equip_item(text) to authenticated;
