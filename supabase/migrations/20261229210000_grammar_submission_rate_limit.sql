-- Atomically limit repeated Grammar score submissions per authenticated learner.
create table if not exists public.grammar_submission_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  attempt_count integer not null check (attempt_count >= 1),
  updated_at timestamptz not null default now()
);

alter table public.grammar_submission_rate_limits enable row level security;
alter table public.grammar_submission_rate_limits force row level security;
revoke all on table public.grammar_submission_rate_limits from public, anon, authenticated;
grant all on table public.grammar_submission_rate_limits to service_role;

create or replace function public.consume_grammar_submission_slot(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  current_window timestamptz;
  current_count integer;
begin
  if p_user_id is null then
    raise exception 'A user ID is required.';
  end if;

  -- Serialize simultaneous requests for the same user so parallel submissions
  -- cannot bypass the limit.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  select window_started_at, attempt_count
    into current_window, current_count
    from public.grammar_submission_rate_limits
   where user_id = p_user_id
   for update;

  if not found then
    insert into public.grammar_submission_rate_limits
      (user_id, window_started_at, attempt_count, updated_at)
    values (p_user_id, now(), 1, now());
    return true;
  end if;

  if current_window <= now() - interval '10 minutes' then
    update public.grammar_submission_rate_limits
       set window_started_at = now(), attempt_count = 1, updated_at = now()
     where user_id = p_user_id;
    return true;
  end if;

  if current_count >= 10 then
    return false;
  end if;

  update public.grammar_submission_rate_limits
     set attempt_count = current_count + 1, updated_at = now()
   where user_id = p_user_id;
  return true;
end;
$$;

revoke all on function public.consume_grammar_submission_slot(uuid) from public, anon, authenticated;
grant execute on function public.consume_grammar_submission_slot(uuid) to service_role;
