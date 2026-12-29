-- Bound authenticated AI tutor usage per learner to protect availability and provider quotas.
create table if not exists private.ptg_ai_request_windows (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

alter table private.ptg_ai_request_windows enable row level security;
alter table private.ptg_ai_request_windows force row level security;
revoke all on table private.ptg_ai_request_windows from public, anon, authenticated;
grant all on table private.ptg_ai_request_windows to service_role;

create or replace function public.consume_ptg_ai_request_slot(
  p_user_id uuid,
  p_limit integer default 15,
  p_window_seconds integer default 600
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_started_at timestamptz;
  v_count integer;
  v_now timestamptz := clock_timestamp();
begin
  if p_user_id is null or p_limit < 1 or p_limit > 100 or p_window_seconds < 60 or p_window_seconds > 86400 then
    raise exception 'Invalid AI rate limit parameters';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('ptg-ai:' || p_user_id::text, 0));

  select window_started_at, request_count
    into v_started_at, v_count
    from private.ptg_ai_request_windows
    where user_id = p_user_id
    for update;

  if not found then
    insert into private.ptg_ai_request_windows(user_id, window_started_at, request_count)
    values (p_user_id, v_now, 1);
    return true;
  end if;

  if v_started_at <= v_now - make_interval(secs => p_window_seconds) then
    update private.ptg_ai_request_windows
      set window_started_at = v_now, request_count = 1
      where user_id = p_user_id;
    return true;
  end if;

  if v_count >= p_limit then
    return false;
  end if;

  update private.ptg_ai_request_windows
    set request_count = v_count + 1
    where user_id = p_user_id;
  return true;
end;
$$;

revoke all on function public.consume_ptg_ai_request_slot(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_ptg_ai_request_slot(uuid, integer, integer) to service_role;
