create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

revoke insert, update, delete on public.learning_sessions from authenticated;
grant select on public.learning_sessions to authenticated;
drop policy if exists learning_sessions_insert_own on public.learning_sessions;
drop policy if exists learning_sessions_update_own on public.learning_sessions;

create or replace function private.start_learning_session(p_activity text, p_client_session_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_activity is null or char_length(p_activity) < 1 or char_length(p_activity) > 80 then raise exception 'Invalid activity'; end if;
  update public.learning_sessions set status='expired', ended_at=last_heartbeat_at
   where user_id=v_user and status='active' and last_heartbeat_at < now()-interval '60 seconds';
  insert into public.learning_sessions(user_id,client_session_id,activity)
   values(v_user,p_client_session_id,p_activity) returning id into v_id;
  return v_id;
end;
$$;

create or replace function private.heartbeat_learning_session(p_session_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_seconds integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.learning_sessions
   set active_seconds=least(7200,active_seconds+case when extract(epoch from(now()-last_heartbeat_at)) between 0 and 45 then floor(extract(epoch from(now()-last_heartbeat_at)))::integer else 0 end),
       last_heartbeat_at=now()
   where id=p_session_id and user_id=(select auth.uid()) and status='active'
   returning active_seconds into v_seconds;
  return coalesce(v_seconds,0);
end;
$$;

create or replace function private.end_learning_session(p_session_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_seconds integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.learning_sessions
   set active_seconds=least(7200,active_seconds+case when extract(epoch from(now()-last_heartbeat_at)) between 0 and 45 then floor(extract(epoch from(now()-last_heartbeat_at)))::integer else 0 end),
       last_heartbeat_at=now(),ended_at=now(),status='completed'
   where id=p_session_id and user_id=(select auth.uid()) and status='active'
   returning active_seconds into v_seconds;
  return coalesce(v_seconds,0);
end;
$$;

revoke all on function private.start_learning_session(text,uuid) from public,anon,authenticated;
revoke all on function private.heartbeat_learning_session(uuid) from public,anon,authenticated;
revoke all on function private.end_learning_session(uuid) from public,anon,authenticated;
grant execute on function private.start_learning_session(text,uuid) to authenticated;
grant execute on function private.heartbeat_learning_session(uuid) to authenticated;
grant execute on function private.end_learning_session(uuid) to authenticated;

create or replace function public.start_learning_session(p_activity text, p_client_session_id uuid)
returns uuid language sql security invoker set search_path = '' as $$
  select private.start_learning_session(p_activity,p_client_session_id);
$$;
create or replace function public.heartbeat_learning_session(p_session_id uuid)
returns integer language sql security invoker set search_path = '' as $$
  select private.heartbeat_learning_session(p_session_id);
$$;
create or replace function public.end_learning_session(p_session_id uuid)
returns integer language sql security invoker set search_path = '' as $$
  select private.end_learning_session(p_session_id);
$$;

revoke all on function public.start_learning_session(text,uuid) from public,anon,authenticated;
revoke all on function public.heartbeat_learning_session(uuid) from public,anon,authenticated;
revoke all on function public.end_learning_session(uuid) from public,anon,authenticated;
grant execute on function public.start_learning_session(text,uuid) to authenticated;
grant execute on function public.heartbeat_learning_session(uuid) to authenticated;
grant execute on function public.end_learning_session(uuid) to authenticated;
