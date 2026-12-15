create or replace function private.start_learning_session(p_activity text, p_client_session_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_id uuid; v_now timestamptz := clock_timestamp();
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_activity is null or char_length(p_activity) < 1 or char_length(p_activity) > 80 then raise exception 'Invalid activity'; end if;
  update public.learning_sessions set status='expired', ended_at=last_heartbeat_at
   where user_id=v_user and status='active' and last_heartbeat_at < v_now-interval '60 seconds';
  insert into public.learning_sessions(user_id,client_session_id,activity,started_at,last_heartbeat_at)
   values(v_user,p_client_session_id,p_activity,v_now,v_now) returning id into v_id;
  return v_id;
end;
$$;

create or replace function private.heartbeat_learning_session(p_session_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_seconds integer; v_now timestamptz := clock_timestamp();
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.learning_sessions
   set active_seconds=least(7200,active_seconds+case when extract(epoch from(v_now-last_heartbeat_at)) between 0 and 45 then floor(extract(epoch from(v_now-last_heartbeat_at)))::integer else 0 end),
       last_heartbeat_at=v_now
   where id=p_session_id and user_id=(select auth.uid()) and status='active'
   returning active_seconds into v_seconds;
  return coalesce(v_seconds,0);
end;
$$;

create or replace function private.end_learning_session(p_session_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_seconds integer; v_now timestamptz := clock_timestamp();
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.learning_sessions
   set active_seconds=least(7200,active_seconds+case when extract(epoch from(v_now-last_heartbeat_at)) between 0 and 45 then floor(extract(epoch from(v_now-last_heartbeat_at)))::integer else 0 end),
       last_heartbeat_at=v_now,ended_at=v_now,status='completed'
   where id=p_session_id and user_id=(select auth.uid()) and status='active'
   returning active_seconds into v_seconds;
  return coalesce(v_seconds,0);
end;
$$;
