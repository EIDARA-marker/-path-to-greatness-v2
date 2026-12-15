create or replace function public.list_admin_reserved_player_ids()
returns table(player_number text, assigned_to uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or not exists(select 1 from public.admin_users a where a.user_id=uid) then
    raise exception 'Admin permission required';
  end if;
  return query
  select r.player_number, r.owner_id
  from public.player_id_registry r
  where r.is_admin_reserved = true
  order by length(r.player_number), r.player_number;
end;
$$;

revoke execute on function public.list_admin_reserved_player_ids() from public, anon;
grant execute on function public.list_admin_reserved_player_ids() to authenticated;
