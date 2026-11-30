-- Unified learning XP and rank progression for Path to Greatness.
create table if not exists public.user_progression (
  user_id uuid primary key references auth.users(id) on delete cascade,
  xp_total bigint not null default 0 check (xp_total >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_progression_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null,
  source_id text not null,
  xp_awarded integer not null check (xp_awarded between 1 and 100),
  created_at timestamptz not null default now(),
  constraint user_progression_events_once unique(user_id, source_type, source_id)
);

alter table public.user_progression enable row level security;
alter table public.user_progression_events enable row level security;
drop policy if exists "Users read own progression" on public.user_progression;
create policy "Users read own progression" on public.user_progression
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Users read own progression events" on public.user_progression_events;
create policy "Users read own progression events" on public.user_progression_events
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.user_progression, public.user_progression_events to authenticated;
revoke insert, update, delete on public.user_progression, public.user_progression_events from anon, authenticated;
grant all on public.user_progression, public.user_progression_events to service_role;
grant usage, select on sequence public.user_progression_events_id_seq to service_role;

-- Internal idempotent award helper. The unique event key prevents replayed requests
-- from awarding XP more than once.
create or replace function public._award_progression_event(
  p_user_id uuid, p_source_type text, p_source_id text, p_xp integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_rows integer;
begin
  if p_user_id is null or p_xp not between 1 and 100 then return; end if;
  if p_source_id is null or length(p_source_id) = 0 or length(p_source_id) > 128 then return; end if;

  insert into public.user_progression_events(user_id, source_type, source_id, xp_awarded)
  values (p_user_id, p_source_type, p_source_id, p_xp)
  on conflict (user_id, source_type, source_id) do nothing;
  get diagnostics inserted_rows = row_count;

  if inserted_rows > 0 then
    insert into public.user_progression(user_id, xp_total, updated_at)
    values (p_user_id, p_xp, now())
    on conflict (user_id) do update
      set xp_total = public.user_progression.xp_total + excluded.xp_total,
          updated_at = now();
  end if;
end;
$$;
revoke all on function public._award_progression_event(uuid,text,text,integer) from public, anon, authenticated;

create or replace function public.award_learning_xp(
  p_source_type text, p_source_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  total bigint;
  amount integer;
  source_numeric_id bigint;
begin
  if uid is null then raise exception 'Login required'; end if;
  if p_source_id is null or length(p_source_id) = 0 or length(p_source_id) > 128 then
    raise exception 'Invalid XP source id';
  end if;

  if p_source_type in ('vocabulary_lesson','grammar_lesson','writing_submission','speaking_submission','review') then
    if p_source_id !~ '^[0-9]+$' then raise exception 'Invalid XP source id'; end if;
    source_numeric_id := p_source_id::bigint;
  end if;

  if p_source_type = 'vocabulary_lesson' or p_source_type = 'grammar_lesson' then
    if not exists(
      select 1 from public.lesson_progress lp
      where lp.user_id=uid
        and lp.lesson_kind=case when p_source_type='vocabulary_lesson' then 'vocabulary' else 'grammar' end
        and lp.lesson_id=source_numeric_id
        and lp.status='completed'
    ) then raise exception 'Completed lesson not found'; end if;
    amount := case when p_source_type='grammar_lesson' then 15 else 10 end;
  elsif p_source_type = 'writing_submission' then
    if not exists(select 1 from public.writing_submissions where id=source_numeric_id and user_id=uid) then
      raise exception 'Writing submission not found';
    end if;
    amount := 20;
  elsif p_source_type = 'speaking_submission' then
    if not exists(select 1 from public.speaking_submissions where id=source_numeric_id and user_id=uid) then
      raise exception 'Speaking submission not found';
    end if;
    amount := 20;
  elsif p_source_type = 'review' then
    if not exists(select 1 from public.review_queue where id=source_numeric_id and user_id=uid and last_reviewed_at is not null) then
      raise exception 'Reviewed card not found';
    end if;
    amount := 3;
  else
    raise exception 'Invalid XP source';
  end if;

  perform public._award_progression_event(uid, p_source_type, p_source_id, amount);
  select xp_total into total from public.user_progression where user_id = uid;
  return jsonb_build_object('xp_total', coalesce(total,0), 'xp_awarded', amount);
end;
$$;
revoke all on function public.award_learning_xp(text,text) from public, anon;
grant execute on function public.award_learning_xp(text,text) to authenticated;

create or replace function public.award_dtm_xp_after_finish()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.finished_at is null and new.finished_at is not null then
    perform public._award_progression_event(new.user_id, 'dtm', new.id::text, 25);
  end if;
  return new;
end;
$$;
drop trigger if exists dtm_award_progression_xp on public.dtm_attempts;
create trigger dtm_award_progression_xp
  after update of finished_at on public.dtm_attempts
  for each row execute function public.award_dtm_xp_after_finish();

create or replace function public.award_battle_xp_after_finish()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  player record;
  top_score integer;
  amount integer;
begin
  if old.status is distinct from new.status and new.status = 'completed' then
    select max(score) into top_score
    from public.battle_room_players where room_id = new.id;
    for player in
      select user_id, score from public.battle_room_players where room_id = new.id
    loop
      amount := case when player.score = top_score then 25 else 15 end;
      perform public._award_progression_event(player.user_id, 'battle', new.id::text, amount);
    end loop;
  end if;
  return new;
end;
$$;
drop trigger if exists battle_award_progression_xp on public.battle_rooms;
create trigger battle_award_progression_xp
  after update of status on public.battle_rooms
  for each row execute function public.award_battle_xp_after_finish();
revoke all on function public.award_dtm_xp_after_finish() from public, anon, authenticated;
revoke all on function public.award_battle_xp_after_finish() from public, anon, authenticated;
