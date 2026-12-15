create table if not exists public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_session_id uuid not null,
  activity text not null check (char_length(activity) between 1 and 80),
  started_at timestamptz not null default now(),
  last_heartbeat_at timestamptz not null default now(),
  ended_at timestamptz,
  active_seconds integer not null default 0 check (active_seconds between 0 and 7200),
  status text not null default 'active' check (status in ('active','completed','expired')),
  created_at timestamptz not null default now(),
  unique (user_id, client_session_id)
);

create index if not exists learning_sessions_user_started_idx
  on public.learning_sessions (user_id, started_at desc);

alter table public.learning_sessions enable row level security;
grant select, insert, update on public.learning_sessions to authenticated;
revoke all on public.learning_sessions from anon;

drop policy if exists learning_sessions_select_own on public.learning_sessions;
create policy learning_sessions_select_own on public.learning_sessions
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists learning_sessions_insert_own on public.learning_sessions;
create policy learning_sessions_insert_own on public.learning_sessions
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists learning_sessions_update_own on public.learning_sessions;
create policy learning_sessions_update_own on public.learning_sessions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.start_learning_session(p_activity text, p_client_session_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_activity is null or char_length(p_activity) < 1 or char_length(p_activity) > 80 then raise exception 'Invalid activity'; end if;
  update public.learning_sessions set status='expired', ended_at=last_heartbeat_at
   where user_id=v_user and status='active' and last_heartbeat_at < now()-interval '60 seconds';
  insert into public.learning_sessions(user_id,client_session_id,activity) values(v_user,p_client_session_id,p_activity) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.heartbeat_learning_session(p_session_id uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_seconds integer;
begin
  update public.learning_sessions
   set active_seconds=least(7200,active_seconds+case when extract(epoch from(now()-last_heartbeat_at)) between 0 and 45 then floor(extract(epoch from(now()-last_heartbeat_at)))::integer else 0 end),
       last_heartbeat_at=now()
   where id=p_session_id and user_id=(select auth.uid()) and status='active'
   returning active_seconds into v_seconds;
  return coalesce(v_seconds,0);
end;
$$;

create or replace function public.end_learning_session(p_session_id uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_seconds integer;
begin
  update public.learning_sessions
   set active_seconds=least(7200,active_seconds+case when extract(epoch from(now()-last_heartbeat_at)) between 0 and 45 then floor(extract(epoch from(now()-last_heartbeat_at)))::integer else 0 end),
       last_heartbeat_at=now(),ended_at=now(),status='completed'
   where id=p_session_id and user_id=(select auth.uid()) and status='active'
   returning active_seconds into v_seconds;
  return coalesce(v_seconds,0);
end;
$$;

revoke all on function public.start_learning_session(text,uuid) from public,anon;
revoke all on function public.heartbeat_learning_session(uuid) from public,anon;
revoke all on function public.end_learning_session(uuid) from public,anon;
grant execute on function public.start_learning_session(text,uuid) to authenticated;
grant execute on function public.heartbeat_learning_session(uuid) to authenticated;
grant execute on function public.end_learning_session(uuid) to authenticated;
