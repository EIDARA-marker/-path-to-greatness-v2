-- Prevent users from equipping profile cosmetics they do not own.
create or replace function private.guard_profile_equipped_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  equipped record;
begin
  for equipped in
    select category, nullif(item_id, '') as item_id
    from (values
      ('avatars', new.equipped_avatar_id),
      ('frames', new.equipped_frame_id),
      ('profile_themes', new.equipped_theme_id),
      ('badges', new.equipped_badge_id),
      ('titles', new.equipped_title_id),
      ('effects', new.equipped_effect_id),
      ('name_styles', new.equipped_name_style_id),
      ('banners', new.equipped_banner_id),
      ('bundles', new.equipped_decoration_id),
      ('rect_frames', new.equipped_rect_frame_id)
    ) as items(category, item_id)
    where nullif(item_id, '') is not null
  loop
    if not exists (
      select 1
      from public.user_inventory inventory
      join public.shop_items item on item.id = inventory.item_id
      where inventory.user_id = new.id
        and inventory.item_id = equipped.item_id
        and inventory.quantity > 0
        and item.category = equipped.category
    ) then
      raise exception 'PROFILE_ITEM_NOT_OWNED'
        using errcode = '23514',
              detail = 'A profile cosmetic must exist in the learner inventory and match its shop category.';
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function private.guard_profile_equipped_items() from public, anon, authenticated;

drop trigger if exists profiles_guard_equipped_items on public.profiles;
create trigger profiles_guard_equipped_items
before insert or update on public.profiles
for each row execute function private.guard_profile_equipped_items();
