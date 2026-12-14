create or replace function public.admin_grant_user(
  p_user_id uuid,p_plan text default null,p_plan_days integer default 30,
  p_qc bigint default 0,p_xp bigint default 0,p_role text default null,p_reason text default null
)
returns jsonb language sql security definer set search_path = ''
as $$
  select public.admin_grant_user_v2(p_user_id,p_plan,p_plan_days,p_qc,0,p_xp,p_role,p_reason);
$$;
revoke all on function public.admin_grant_user(uuid,text,integer,bigint,bigint,text,text) from public, anon;
grant execute on function public.admin_grant_user(uuid,text,integer,bigint,bigint,text,text) to authenticated;
