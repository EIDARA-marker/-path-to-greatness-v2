-- Allow administrators to find accounts by their permanent numeric Player ID.
create or replace function public.admin_find_users(
  p_query text default ''::text,
  p_limit integer default 20
)
returns table(
  user_id uuid,
  username text,
  display_name text,
  email text,
  xp bigint,
  level integer,
  plan text,
  plan_expires_at timestamp with time zone,
  role text,
  created_at timestamp with time zone
)
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Ruxsat yoq: admin emas';
  end if;

  return query
  select
    u.id,
    p.username,
    p.display_name,
    u.email::text,
    coalesce(ls.xp,0)::bigint,
    coalesce(ls.level,1),
    s.plan,
    s.expires_at,
    r.role,
    u.created_at
  from auth.users u
  left join public.profiles p on p.id=u.id
  left join public.learner_stats ls on ls.user_id=u.id
  left join public.subscriptions s on s.user_id=u.id
  left join public.user_roles r on r.user_id=u.id and r.role in ('admin','super_admin','moderator')
  where
    coalesce(trim(p_query),'')=''
    or u.email ilike '%'||trim(p_query)||'%'
    or coalesce(p.username,'') ilike '%'||trim(p_query)||'%'
    or coalesce(p.display_name,'') ilike '%'||trim(p_query)||'%'
    or coalesce(p.player_number,'')=trim(p_query)
    or u.id::text=trim(p_query)
  order by u.created_at desc
  limit greatest(1,least(coalesce(p_limit,20),50));
end
$function$;
