-- DTM exam foundation for Path to Greatness V2.
-- Battle Lab content is not copied here; admins must add rights-cleared questions.
create table if not exists public.dtm_questions (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (subject in ('ona_tili','matematika','ozb_tarixi','ingliz','fizika','kimyo','biologiya','tarix','geografiya')),
  block text not null check (block in ('majburiy','asosiy')),
  kind text not null default 'sample' check (kind in ('sample','past')),
  year integer,
  topic text,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  answer smallint not null check (answer between 0 and 3),
  explanation text,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists dtm_questions_dedupe
  on public.dtm_questions(subject, block, kind, md5(prompt));
create index if not exists dtm_questions_pool
  on public.dtm_questions(kind, block, subject) where active;

create table if not exists public.dtm_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('sample','past')),
  main1 text not null,
  main2 text not null,
  question_ids uuid[] not null check (cardinality(question_ids) = 90),
  answers jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  finished_at timestamptz,
  score numeric(6,1),
  correct integer,
  block_stats jsonb
);
create index if not exists dtm_attempts_user_recent
  on public.dtm_attempts(user_id, started_at desc);

alter table public.dtm_questions enable row level security;
alter table public.dtm_attempts enable row level security;

drop policy if exists "Admins manage DTM questions" on public.dtm_questions;
create policy "Admins manage DTM questions"
  on public.dtm_questions for all to authenticated
  using (private.is_admin((select auth.uid())))
  with check (private.is_admin((select auth.uid())));

drop policy if exists "Users read own DTM attempts" on public.dtm_attempts;
create policy "Users read own DTM attempts"
  on public.dtm_attempts for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin((select auth.uid())));

grant select, insert, update, delete on public.dtm_questions to authenticated;
grant select on public.dtm_attempts to authenticated;
revoke insert, update, delete on public.dtm_attempts from anon, authenticated;
grant all on public.dtm_questions, public.dtm_attempts to service_role;

-- Starts a server-scored 90-question attempt. Correct answers never leave the database
-- until the attempt is finalized and a result endpoint is added.
create or replace function public.dtm_start(p_kind text, p_main1 text, p_main2 text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  ids uuid[] := '{}'::uuid[];
  picked uuid[];
  b record;
  attempt_id uuid;
  deadline timestamptz;
  question_payload jsonb;
begin
  if uid is null then raise exception 'Login required'; end if;
  if p_kind not in ('sample','past') then raise exception 'Invalid exam type'; end if;
  if p_main1 = p_main2 then raise exception 'Choose two different main subjects'; end if;
  if p_main1 not in ('ingliz','matematika','fizika','kimyo','biologiya','ona_tili','tarix','geografiya')
     or p_main2 not in ('ingliz','matematika','fizika','kimyo','biologiya','ona_tili','tarix','geografiya') then
    raise exception 'Invalid main subject';
  end if;

  for b in
    select * from (values
      ('ona_tili'::text, 'majburiy'::text, 10),
      ('matematika'::text, 'majburiy'::text, 10),
      ('ozb_tarixi'::text, 'majburiy'::text, 10),
      (p_main1, 'asosiy'::text, 30),
      (p_main2, 'asosiy'::text, 30)
    ) as blocks(subject, block, question_count)
  loop
    select coalesce(array_agg(pool.id), '{}'::uuid[]) into picked
    from (
      select q.id
      from public.dtm_questions q
      where q.active and q.kind = p_kind and q.subject = b.subject and q.block = b.block
      order by random()
      limit b.question_count
    ) pool;
    if cardinality(picked) < b.question_count then
      raise exception 'Not enough DTM questions for % (%/%).', b.subject, cardinality(picked), b.question_count;
    end if;
    ids := ids || picked;
  end loop;

  deadline := now() + interval '3 hours';
  insert into public.dtm_attempts(user_id, kind, main1, main2, question_ids, deadline_at)
  values (uid, p_kind, p_main1, p_main2, ids, deadline)
  returning id into attempt_id;

  select jsonb_agg(jsonb_build_object(
    'n', numbered.ordinality,
    'subject', q.subject,
    'topic', q.topic,
    'prompt', q.prompt,
    'options', q.options
  ) order by numbered.ordinality)
  into question_payload
  from unnest(ids) with ordinality as numbered(id, ordinality)
  join public.dtm_questions q on q.id = numbered.id;

  return jsonb_build_object(
    'id', attempt_id,
    'deadline', deadline,
    'questions', coalesce(question_payload, '[]'::jsonb)
  );
end;
$$;

create or replace function public.dtm_save(p_attempt_id uuid, p_answers jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.dtm_attempts%rowtype;
  item record;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if jsonb_typeof(p_answers) <> 'object' then raise exception 'Answers must be an object'; end if;
  for item in select key, value from jsonb_each(p_answers)
  loop
    if item.key !~ '^(0|[1-9][0-9]?)$'
       or item.key::integer > 89
       or jsonb_typeof(item.value) <> 'number'
       or (item.value::text)::integer not between 0 and 3 then
      raise exception 'Invalid answer payload';
    end if;
  end loop;
  select * into a from public.dtm_attempts
  where id = p_attempt_id and user_id = auth.uid()
  for update;
  if not found then raise exception 'Attempt not found'; end if;
  if a.finished_at is not null then return false; end if;
  if now() > a.deadline_at + interval '2500 milliseconds' then return false; end if;
  update public.dtm_attempts set answers = p_answers where id = a.id;
  return true;
end;
$$;

create or replace function public.dtm_finish(p_attempt_id uuid, p_answers jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.dtm_attempts%rowtype;
  final_answers jsonb;
  total_correct integer := 0;
  total_score numeric(6,1) := 0;
  block_correct integer[] := array[0,0,0,0,0];
  block_score numeric(6,1)[] := array[0,0,0,0,0];
  item record;
  chosen integer;
  block_index integer;
  weights numeric[] := array[1.1,1.1,1.1,3.1,2.1];
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  select * into a from public.dtm_attempts
  where id = p_attempt_id and user_id = auth.uid()
  for update;
  if not found then raise exception 'Attempt not found'; end if;
  if a.finished_at is not null then
    return jsonb_build_object('finished', true, 'score', a.score, 'correct', a.correct, 'blocks', a.block_stats);
  end if;

  final_answers := a.answers;
  if p_answers is not null and now() <= a.deadline_at + interval '2500 milliseconds' then
    if jsonb_typeof(p_answers) <> 'object' then raise exception 'Answers must be an object'; end if;

    -- Apply the same strict payload validation as dtm_save. This endpoint can
    -- receive the final autosave directly, so it must not trust client JSON.
    for item in select key, value from jsonb_each(p_answers)
    loop
      if item.key !~ '^(0|[1-9][0-9]?)

  for item in
    select q.answer, (u.ordinality - 1)::integer as idx
    from unnest(a.question_ids) with ordinality as u(id, ordinality)
    join public.dtm_questions q on q.id = u.id
  loop
    chosen := null;
    if final_answers ? item.idx::text then
      chosen := (final_answers ->> item.idx::text)::integer;
    end if;
    if chosen is not null and chosen = item.answer then
      total_correct := total_correct + 1;
      block_index := case
        when item.idx < 10 then 1
        when item.idx < 20 then 2
        when item.idx < 30 then 3
        when item.idx < 60 then 4
        else 5
      end;
      block_correct[block_index] := block_correct[block_index] + 1;
    end if;
  end loop;

  for block_index in 1..5 loop
    block_score[block_index] := round(block_correct[block_index] * weights[block_index], 1);
    total_score := total_score + block_score[block_index];
  end loop;

  update public.dtm_attempts
  set answers = final_answers,
      finished_at = now(),
      score = total_score,
      correct = total_correct,
      block_stats = jsonb_build_array(
        jsonb_build_object('key','m1','correct',block_correct[1],'score',block_score[1],'max',11),
        jsonb_build_object('key','m2','correct',block_correct[2],'score',block_score[2],'max',11),
        jsonb_build_object('key','m3','correct',block_correct[3],'score',block_score[3],'max',11),
        jsonb_build_object('key','a1','correct',block_correct[4],'score',block_score[4],'max',93),
        jsonb_build_object('key','a2','correct',block_correct[5],'score',block_score[5],'max',63)
      )
  where id = a.id;

  return jsonb_build_object(
    'finished', true,
    'score', total_score,
    'max_score', 189,
    'correct', total_correct,
    'blocks', (
      select block_stats from public.dtm_attempts where id = a.id
    )
  );
end;
$$;


-- Loads an owned attempt without exposing answer keys. Finished attempts can be
-- reviewed by a later result UI using the finalized score and block_stats.
create or replace function public.dtm_load(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $
declare
  a public.dtm_attempts%rowtype;
  question_payload jsonb;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  select * into a from public.dtm_attempts
  where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'Attempt not found'; end if;

  if a.finished_at is not null then
    return jsonb_build_object(
      'done', true, 'id', a.id, 'score', a.score,
      'correct', a.correct, 'blocks', a.block_stats,
      'finished_at', a.finished_at
    );
  end if;

  if now() > a.deadline_at + interval '2500 milliseconds' then
    return public.dtm_finish(a.id, null) || jsonb_build_object('done', true);
  end if;

  select jsonb_agg(jsonb_build_object(
    'n', numbered.ordinality,
    'subject', q.subject,
    'topic', q.topic,
    'prompt', q.prompt,
    'options', q.options
  ) order by numbered.ordinality)
  into question_payload
  from unnest(a.question_ids) with ordinality as numbered(id, ordinality)
  join public.dtm_questions q on q.id = numbered.id;

  return jsonb_build_object(
    'done', false, 'id', a.id, 'kind', a.kind,
    'main1', a.main1, 'main2', a.main2,
    'deadline', a.deadline_at, 'started_at', a.started_at,
    'answers', a.answers,
    'questions', coalesce(question_payload, '[]'::jsonb)
  );
end;
$;

revoke all on function public.dtm_start(text,text,text) from public, anon;
revoke all on function public.dtm_save(uuid,jsonb) from public, anon;
revoke all on function public.dtm_finish(uuid,jsonb) from public, anon;
revoke all on function public.dtm_load(uuid) from public, anon;
grant execute on function public.dtm_start(text,text,text) to authenticated;
grant execute on function public.dtm_save(uuid,jsonb) to authenticated;
grant execute on function public.dtm_finish(uuid,jsonb) to authenticated;
grant execute on function public.dtm_load(uuid) to authenticated;

         or item.key::integer > 89
         or jsonb_typeof(item.value) <> 'number'
         or item.value::text !~ '^[0-3]

  for item in
    select q.answer, (u.ordinality - 1)::integer as idx
    from unnest(a.question_ids) with ordinality as u(id, ordinality)
    join public.dtm_questions q on q.id = u.id
  loop
    chosen := null;
    if final_answers ? item.idx::text then
      chosen := (final_answers ->> item.idx::text)::integer;
    end if;
    if chosen is not null and chosen = item.answer then
      total_correct := total_correct + 1;
      block_index := case
        when item.idx < 10 then 1
        when item.idx < 20 then 2
        when item.idx < 30 then 3
        when item.idx < 60 then 4
        else 5
      end;
      block_correct[block_index] := block_correct[block_index] + 1;
    end if;
  end loop;

  for block_index in 1..5 loop
    block_score[block_index] := round(block_correct[block_index] * weights[block_index], 1);
    total_score := total_score + block_score[block_index];
  end loop;

  update public.dtm_attempts
  set answers = final_answers,
      finished_at = now(),
      score = total_score,
      correct = total_correct,
      block_stats = jsonb_build_array(
        jsonb_build_object('key','m1','correct',block_correct[1],'score',block_score[1],'max',11),
        jsonb_build_object('key','m2','correct',block_correct[2],'score',block_score[2],'max',11),
        jsonb_build_object('key','m3','correct',block_correct[3],'score',block_score[3],'max',11),
        jsonb_build_object('key','a1','correct',block_correct[4],'score',block_score[4],'max',93),
        jsonb_build_object('key','a2','correct',block_correct[5],'score',block_score[5],'max',63)
      )
  where id = a.id;

  return jsonb_build_object(
    'finished', true,
    'score', total_score,
    'max_score', 189,
    'correct', total_correct,
    'blocks', (
      select block_stats from public.dtm_attempts where id = a.id
    )
  );
end;
$$;


-- Loads an owned attempt without exposing answer keys. Finished attempts can be
-- reviewed by a later result UI using the finalized score and block_stats.
create or replace function public.dtm_load(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $
declare
  a public.dtm_attempts%rowtype;
  question_payload jsonb;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  select * into a from public.dtm_attempts
  where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'Attempt not found'; end if;

  if a.finished_at is not null then
    return jsonb_build_object(
      'done', true, 'id', a.id, 'score', a.score,
      'correct', a.correct, 'blocks', a.block_stats,
      'finished_at', a.finished_at
    );
  end if;

  if now() > a.deadline_at + interval '2500 milliseconds' then
    return public.dtm_finish(a.id, null) || jsonb_build_object('done', true);
  end if;

  select jsonb_agg(jsonb_build_object(
    'n', numbered.ordinality,
    'subject', q.subject,
    'topic', q.topic,
    'prompt', q.prompt,
    'options', q.options
  ) order by numbered.ordinality)
  into question_payload
  from unnest(a.question_ids) with ordinality as numbered(id, ordinality)
  join public.dtm_questions q on q.id = numbered.id;

  return jsonb_build_object(
    'done', false, 'id', a.id, 'kind', a.kind,
    'main1', a.main1, 'main2', a.main2,
    'deadline', a.deadline_at, 'started_at', a.started_at,
    'answers', a.answers,
    'questions', coalesce(question_payload, '[]'::jsonb)
  );
end;
$;

revoke all on function public.dtm_start(text,text,text) from public, anon;
revoke all on function public.dtm_save(uuid,jsonb) from public, anon;
revoke all on function public.dtm_finish(uuid,jsonb) from public, anon;
revoke all on function public.dtm_load(uuid) from public, anon;
grant execute on function public.dtm_start(text,text,text) to authenticated;
grant execute on function public.dtm_save(uuid,jsonb) to authenticated;
grant execute on function public.dtm_finish(uuid,jsonb) to authenticated;
grant execute on function public.dtm_load(uuid) to authenticated;
 then
        raise exception 'Invalid answer payload';
      end if;
    end loop;

    final_answers := p_answers;
  end if;

  for item in
    select q.answer, (u.ordinality - 1)::integer as idx
    from unnest(a.question_ids) with ordinality as u(id, ordinality)
    join public.dtm_questions q on q.id = u.id
  loop
    chosen := null;
    if final_answers ? item.idx::text then
      chosen := (final_answers ->> item.idx::text)::integer;
    end if;
    if chosen is not null and chosen = item.answer then
      total_correct := total_correct + 1;
      block_index := case
        when item.idx < 10 then 1
        when item.idx < 20 then 2
        when item.idx < 30 then 3
        when item.idx < 60 then 4
        else 5
      end;
      block_correct[block_index] := block_correct[block_index] + 1;
    end if;
  end loop;

  for block_index in 1..5 loop
    block_score[block_index] := round(block_correct[block_index] * weights[block_index], 1);
    total_score := total_score + block_score[block_index];
  end loop;

  update public.dtm_attempts
  set answers = final_answers,
      finished_at = now(),
      score = total_score,
      correct = total_correct,
      block_stats = jsonb_build_array(
        jsonb_build_object('key','m1','correct',block_correct[1],'score',block_score[1],'max',11),
        jsonb_build_object('key','m2','correct',block_correct[2],'score',block_score[2],'max',11),
        jsonb_build_object('key','m3','correct',block_correct[3],'score',block_score[3],'max',11),
        jsonb_build_object('key','a1','correct',block_correct[4],'score',block_score[4],'max',93),
        jsonb_build_object('key','a2','correct',block_correct[5],'score',block_score[5],'max',63)
      )
  where id = a.id;

  return jsonb_build_object(
    'finished', true,
    'score', total_score,
    'max_score', 189,
    'correct', total_correct,
    'blocks', (
      select block_stats from public.dtm_attempts where id = a.id
    )
  );
end;
$$;


-- Loads an owned attempt without exposing answer keys. Finished attempts can be
-- reviewed by a later result UI using the finalized score and block_stats.
create or replace function public.dtm_load(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $
declare
  a public.dtm_attempts%rowtype;
  question_payload jsonb;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  select * into a from public.dtm_attempts
  where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'Attempt not found'; end if;

  if a.finished_at is not null then
    return jsonb_build_object(
      'done', true, 'id', a.id, 'score', a.score,
      'correct', a.correct, 'blocks', a.block_stats,
      'finished_at', a.finished_at
    );
  end if;

  if now() > a.deadline_at + interval '2500 milliseconds' then
    return public.dtm_finish(a.id, null) || jsonb_build_object('done', true);
  end if;

  select jsonb_agg(jsonb_build_object(
    'n', numbered.ordinality,
    'subject', q.subject,
    'topic', q.topic,
    'prompt', q.prompt,
    'options', q.options
  ) order by numbered.ordinality)
  into question_payload
  from unnest(a.question_ids) with ordinality as numbered(id, ordinality)
  join public.dtm_questions q on q.id = numbered.id;

  return jsonb_build_object(
    'done', false, 'id', a.id, 'kind', a.kind,
    'main1', a.main1, 'main2', a.main2,
    'deadline', a.deadline_at, 'started_at', a.started_at,
    'answers', a.answers,
    'questions', coalesce(question_payload, '[]'::jsonb)
  );
end;
$;

revoke all on function public.dtm_start(text,text,text) from public, anon;
revoke all on function public.dtm_save(uuid,jsonb) from public, anon;
revoke all on function public.dtm_finish(uuid,jsonb) from public, anon;
revoke all on function public.dtm_load(uuid) from public, anon;
grant execute on function public.dtm_start(text,text,text) to authenticated;
grant execute on function public.dtm_save(uuid,jsonb) to authenticated;
grant execute on function public.dtm_finish(uuid,jsonb) to authenticated;
grant execute on function public.dtm_load(uuid) to authenticated;
