-- Full CEFR Multilevel + IELTS Academic exam flow, built on the existing exam-mode schema.
alter table public.exam_mode_sessions
  add column if not exists stage_started_at timestamptz,
  add column if not exists stage_deadline timestamptz,
  add column if not exists question_set_version integer;

create unique index if not exists exam_question_sets_cefr_version_unique
  on public.exam_question_sets(version) where track='CEFR_MULTILEVEL';
create unique index if not exists exam_question_sets_ielts_version_unique
  on public.exam_question_sets(ielts_module,version) where track='IELTS';
create index if not exists exam_question_sets_published_lookup
  on public.exam_question_sets(track, ielts_module, status, version desc);
create index if not exists exam_questions_set_stage_order
  on public.exam_questions(set_id, stage, part_number, sequence_number);
create unique index if not exists exam_questions_set_stage_part_sequence_unique
  on public.exam_questions(set_id, stage, part_number, sequence_number);
create unique index if not exists exam_responses_session_question_unique
  on public.exam_responses(session_id, question_id);

-- Bank access: only admins can manage sets and keys. Learners can read questions
-- only when a published set is attached to their own exam session.
drop policy if exists exam_question_sets_admin_all on public.exam_question_sets;
create policy exam_question_sets_admin_all on public.exam_question_sets
  for all to authenticated
  using (private.is_admin((select auth.uid())))
  with check (private.is_admin((select auth.uid())));

drop policy if exists exam_questions_admin_all on public.exam_questions;
create policy exam_questions_admin_all on public.exam_questions
  for all to authenticated
  using (private.is_admin((select auth.uid())))
  with check (private.is_admin((select auth.uid())));

drop policy if exists exam_questions_learner_read_assigned on public.exam_questions;
create policy exam_questions_learner_read_assigned on public.exam_questions
  for select to authenticated
  using (
    exists (
      select 1
      from public.exam_session_forms f
      join public.exam_mode_sessions s on s.id = f.session_id
      where f.set_id = exam_questions.set_id
        and s.user_id = (select auth.uid())
    )
  );

drop policy if exists exam_answer_keys_admin_all on public.exam_answer_keys;
create policy exam_answer_keys_admin_all on public.exam_answer_keys
  for all to authenticated
  using (private.is_admin((select auth.uid())))
  with check (private.is_admin((select auth.uid())));

drop policy if exists exam_session_forms_read_own on public.exam_session_forms;
create policy exam_session_forms_read_own on public.exam_session_forms
  for select to authenticated
  using (
    exists (
      select 1 from public.exam_mode_sessions s
      where s.id = exam_session_forms.session_id
        and s.user_id = (select auth.uid())
    )
  );

grant select on public.exam_mode_sessions, public.exam_session_forms, public.exam_responses, public.exam_questions to authenticated;
grant select, insert, update, delete on public.exam_question_sets, public.exam_answer_keys to authenticated;
grant select, insert, update, delete on public.exam_questions to authenticated;

-- All session/response mutations go through deadline-aware RPCs.
revoke insert, update, delete on public.exam_mode_sessions from authenticated;
revoke insert, update, delete on public.exam_session_forms from authenticated;
revoke insert, update, delete on public.exam_responses from authenticated;


-- Published exam content is immutable. Admins publish a new version for changes.
create or replace function private.prevent_published_exam_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_set_id uuid;
  v_status text;
begin
  if tg_table_name='exam_question_sets' then
    if tg_op='DELETE' and old.status='published' then
      raise exception 'PUBLISHED_EXAM_SET_IMMUTABLE';
    elsif tg_op='UPDATE' and old.status='published' then
      if new.status='retired' and (to_jsonb(new)-'status')=(to_jsonb(old)-'status') then return new; end if;
      raise exception 'PUBLISHED_EXAM_SET_IMMUTABLE';
    end if;
    if tg_op='DELETE' then return old; else return new; end if;
  elsif tg_table_name='exam_questions' then
    v_set_id:=case when tg_op='DELETE' then old.set_id else new.set_id end;
  else
    if tg_op='DELETE' then
      select q.set_id into v_set_id from public.exam_questions q where q.id=old.question_id;
    else
      select q.set_id into v_set_id from public.exam_questions q where q.id=new.question_id;
    end if;
  end if;
  select status into v_status from public.exam_question_sets where id=v_set_id;
  if v_status='published' then raise exception 'PUBLISHED_EXAM_SET_IMMUTABLE'; end if;
  if tg_op='DELETE' then return old; else return new; end if;
end;
$function$;

drop trigger if exists exam_question_sets_immutable on public.exam_question_sets;
create trigger exam_question_sets_immutable
before update or delete on public.exam_question_sets
for each row execute function private.prevent_published_exam_mutation();

drop trigger if exists exam_questions_immutable on public.exam_questions;
create trigger exam_questions_immutable
before insert or update or delete on public.exam_questions
for each row execute function private.prevent_published_exam_mutation();

drop trigger if exists exam_answer_keys_immutable on public.exam_answer_keys;
create trigger exam_answer_keys_immutable
before insert or update or delete on public.exam_answer_keys
for each row execute function private.prevent_published_exam_mutation();

create or replace function public.admin_import_exam_paper(
  p_track text,
  p_title text,
  p_questions jsonb,
  p_publish boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module text;
  v_level text;
  v_expected integer[];
  v_parts integer[];
  v_version integer;
  v_set_id uuid;
  v_item jsonb;
  v_question_id uuid;
  v_stage text;
  v_counts integer[];
  v_min_words integer[];
begin
  if auth.uid() is null or not private.is_admin(auth.uid()) then
    raise exception 'ADMIN_REQUIRED';
  end if;
  if p_track is null or p_track not in ('CEFR_MULTILEVEL','IELTS') then
    raise exception 'INVALID_TRACK';
  end if;
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' then
    raise exception 'QUESTIONS_MUST_BE_ARRAY';
  end if;
  v_module := case when p_track='IELTS' then 'ACADEMIC' else null end;
  v_level := case when p_track='IELTS' then 'ACADEMIC' else 'MULTILEVEL' end;
  if p_track='CEFR_MULTILEVEL' then
    v_expected := array[35,35,3,3];
    v_parts := array[6,5,2,3];
  else
    v_expected := array[40,40,2,3];
    v_parts := array[4,3,2,3];
  end if;

  select array[
    (count(*) filter (where e->>'stage'='listening'))::integer,
    (count(*) filter (where e->>'stage'='reading'))::integer,
    (count(*) filter (where e->>'stage'='writing'))::integer,
    (count(*) filter (where e->>'stage'='speaking'))::integer
  ] into v_counts
  from jsonb_array_elements(p_questions) e;
  if v_counts <> v_expected then
    raise exception 'INVALID_QUESTION_COUNTS';
  end if;

  if (select count(distinct (e->>'part_number')::integer) from jsonb_array_elements(p_questions) e where e->>'stage'='listening') <> v_parts[1]
    or (select count(distinct (e->>'part_number')::integer) from jsonb_array_elements(p_questions) e where e->>'stage'='reading') <> v_parts[2]
    or (select count(distinct (e->>'part_number')::integer) from jsonb_array_elements(p_questions) e where e->>'stage'='writing') <> v_parts[3]
    or (select count(distinct (e->>'part_number')::integer) from jsonb_array_elements(p_questions) e where e->>'stage'='speaking') <> v_parts[4] then
    raise exception 'INVALID_PART_COUNTS';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_questions) e
    where coalesce(e->>'stage','') not in ('listening','reading','writing','speaking')
      or coalesce(e->>'question_type','') not in ('multiple_choice','multi_select','short_answer','true_false_not_given','matching','writing_task','speaking_prompt')
      or coalesce(e->>'prompt','')=''
      or coalesce((e->>'part_number')::integer,0)<1
      or coalesce((e->>'sequence_number')::integer,0)<1
  ) then
    raise exception 'INVALID_QUESTION_FIELDS';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage' in ('listening','reading') and not (e ? 'answer')
  ) then
    raise exception 'OBJECTIVE_ANSWER_KEY_MISSING';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='listening' and coalesce(e->'metadata'->>'audio_path','')=''
  ) then
    raise exception 'LISTENING_AUDIO_PATH_MISSING';
  end if;

  if exists (
    select 1 from (
      select (e->>'part_number')::integer as part_number,
             count(distinct e->'metadata'->>'audio_path') as audio_count
      from jsonb_array_elements(p_questions) e
      where e->>'stage'='listening'
      group by (e->>'part_number')::integer
    ) parts where audio_count<>1
  ) then
    raise exception 'LISTENING_AUDIO_MUST_BE_ONE_FILE_PER_PART';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='listening'
      and not exists (
        select 1 from storage.objects o
        where o.bucket_id='exam-listening-audio'
          and o.name=e->'metadata'->>'audio_path'
      )
  ) then
    raise exception 'LISTENING_AUDIO_FILE_NOT_FOUND';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='reading' and coalesce(e->>'stimulus','')=''
  ) then
    raise exception 'READING_PASSAGE_MISSING';
  end if;

  select array_agg(coalesce((e->'metadata'->>'min_words')::integer,0) order by (e->>'sequence_number')::integer)
  into v_min_words
  from jsonb_array_elements(p_questions) e where e->>'stage'='writing';
  if p_track='CEFR_MULTILEVEL' and v_min_words <> array[50,120,180] then
    raise exception 'CEFR_WRITING_WORD_LIMITS_MUST_BE_50_120_180';
  elsif p_track='IELTS' and v_min_words <> array[150,250] then
    raise exception 'IELTS_WRITING_WORD_LIMITS_MUST_BE_150_250';
  end if;

  select coalesce(max(version),0)+1 into v_version
  from public.exam_question_sets
  where track=p_track and ielts_module is not distinct from v_module;

  insert into public.exam_question_sets(track,ielts_module,level,version,title,status,published_at)
  values(p_track,v_module,v_level,v_version,coalesce(nullif(p_title,''),v_level||' Full Exam'),
    'draft',null)
  returning id into v_set_id;

  for v_item in select value from jsonb_array_elements(p_questions)
  loop
    insert into public.exam_questions(
      set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
    )
    values(
      v_set_id,
      v_item->>'stage',
      (v_item->>'part_number')::integer,
      (v_item->>'sequence_number')::integer,
      v_item->>'question_type',
      v_item->>'prompt',
      nullif(v_item->>'stimulus',''),
      v_item->'options',
      greatest(0.01,coalesce((v_item->>'points')::numeric,1)),
      coalesce(v_item->'metadata','{}'::jsonb)
    )
    returning id into v_question_id;

    insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
    values(
      v_question_id,
      coalesce(v_item->'answer','null'::jsonb),
      coalesce(v_item->>'explanation',''),
      coalesce(v_item->'scoring_rubric','{}'::jsonb)
    );
  end loop;

  if p_publish then
    update public.exam_question_sets
      set status='published',published_at=now()
      where id=v_set_id;
  end if;
  return v_set_id;
end;
$$;

create or replace function public.start_full_exam(p_track text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module text;
  v_set public.exam_question_sets%rowtype;
  v_session uuid;
  v_expected integer[];
  v_parts integer[];
  v_counts integer[];
  v_duration integer := 2700;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_track not in ('CEFR_MULTILEVEL','IELTS') then raise exception 'INVALID_TRACK'; end if;
  v_module := case when p_track='IELTS' then 'ACADEMIC' else null end;
  if exists(select 1 from public.exam_mode_sessions s where s.user_id=auth.uid() and s.status in ('in_progress','awaiting_speaking')) then
    raise exception 'ACTIVE_EXAM_EXISTS';
  end if;
  select * into v_set from public.exam_question_sets
  where track=p_track and ielts_module is not distinct from v_module and status='published'
  order by version desc limit 1;
  if not found then raise exception 'NO_PUBLISHED_EXAM_BANK'; end if;

  if p_track='CEFR_MULTILEVEL' then
    v_expected:=array[35,35,3,3];v_parts:=array[6,5,2,3];v_duration:=2700;
  else
    v_expected:=array[40,40,2,3];v_parts:=array[4,3,2,3];v_duration:=1800;
  end if;
  select array[
    (count(*) filter(where stage='listening'))::integer,
    (count(*) filter(where stage='reading'))::integer,
    (count(*) filter(where stage='writing'))::integer,
    (count(*) filter(where stage='speaking'))::integer
  ] into v_counts
  from public.exam_questions where set_id=v_set.id;
  if v_counts<>v_expected then raise exception 'PUBLISHED_BANK_COUNTS_INVALID'; end if;
  if (select count(distinct part_number) from public.exam_questions where set_id=v_set.id and stage='listening')<>v_parts[1]
    or (select count(distinct part_number) from public.exam_questions where set_id=v_set.id and stage='reading')<>v_parts[2]
    or (select count(distinct part_number) from public.exam_questions where set_id=v_set.id and stage='writing')<>v_parts[3]
    or (select count(distinct part_number) from public.exam_questions where set_id=v_set.id and stage='speaking')<>v_parts[4] then
    raise exception 'PUBLISHED_BANK_PART_COUNTS_INVALID';
  end if;
  if exists(
    select 1 from public.exam_questions q
    left join public.exam_answer_keys k on k.question_id=q.id
    where q.set_id=v_set.id and q.stage in ('listening','reading') and k.question_id is null
  ) then raise exception 'PUBLISHED_BANK_ANSWER_KEYS_MISSING'; end if;
  if exists(
    select 1 from public.exam_questions q
    where q.set_id=v_set.id and q.stage='listening'
      and not exists(select 1 from storage.objects o where o.bucket_id='exam-listening-audio' and o.name=q.metadata->>'audio_path')
  ) then raise exception 'PUBLISHED_BANK_AUDIO_MISSING'; end if;

  insert into public.exam_mode_sessions(
    user_id,track,ielts_module,status,current_stage,stage_progress,started_at,stage_started_at,stage_deadline,question_set_version
  )
  values(auth.uid(),p_track,v_module,'in_progress','listening','{}'::jsonb,now(),now(),
    now()+make_interval(secs=>v_duration),v_set.version)
  returning id into v_session;
  insert into public.exam_session_forms(session_id,set_id) values(v_session,v_set.id);
  return v_session;
end;
$$;

create or replace function public.save_full_exam_response(p_session_id uuid,p_question_id uuid,p_response jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_stage text;
  v_set_id uuid;
begin
  select * into v_session from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid() for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if v_session.stage_deadline is null or now()>v_session.stage_deadline then raise exception 'STAGE_TIME_EXPIRED'; end if;
  select f.set_id into v_set_id from public.exam_session_forms f where f.session_id=p_session_id;
  select q.stage into v_stage from public.exam_questions q where q.id=p_question_id and q.set_id=v_set_id;
  if not found then raise exception 'QUESTION_NOT_IN_ASSIGNED_PAPER'; end if;
  if v_stage<>v_session.current_stage then raise exception 'QUESTION_NOT_IN_CURRENT_STAGE'; end if;
  insert into public.exam_responses(session_id,question_id,user_id,response,saved_at)
  values(p_session_id,p_question_id,auth.uid(),p_response,now())
  on conflict(session_id,question_id) do update set response=excluded.response,saved_at=now();
end;
$$;

create or replace function public.advance_full_exam_stage(p_session_id uuid,p_defer_speaking boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_next text;
  v_seconds integer;
  v_status text := 'in_progress';
  v_deadline timestamptz;
begin
  select * into v_session from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid() for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if v_session.current_stage='speaking' then raise exception 'USE_FINISH_FULL_EXAM';
  elsif v_session.current_stage='listening' then v_next:='reading';v_seconds:=3600;
  elsif v_session.current_stage='reading' then v_next:='writing';v_seconds:=3600;
  else
    v_next:='speaking';
    v_seconds:=case when v_session.track='CEFR_MULTILEVEL' then 900 else 840 end;
    if p_defer_speaking then
      v_status:='awaiting_speaking';
      v_deadline:=null;
    end if;
  end if;
  if v_deadline is null and v_status='in_progress' then v_deadline:=now()+make_interval(secs=>v_seconds); end if;
  update public.exam_mode_sessions
  set current_stage=v_next,status=v_status,stage_started_at=case when v_status='in_progress' then now() else null end,
      stage_deadline=v_deadline,updated_at=now()
  where id=p_session_id;
  return jsonb_build_object('stage',v_next,'status',v_status,'stage_deadline',v_deadline);
end;
$$;

create or replace function public.start_full_exam_speaking(p_session_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_deadline timestamptz;
  v_seconds integer;
begin
  select * into v_session from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid() for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'awaiting_speaking' or v_session.current_stage<>'speaking' then raise exception 'SPEAKING_NOT_WAITING'; end if;
  v_seconds:=case when v_session.track='CEFR_MULTILEVEL' then 900 else 840 end;
  v_deadline:=now()+make_interval(secs=>v_seconds);
  update public.exam_mode_sessions set status='in_progress',stage_started_at=now(),stage_deadline=v_deadline,updated_at=now()
  where id=p_session_id;
  return v_deadline;
end;
$$;

create or replace function public.save_full_exam_ai_feedback(p_session_id uuid,p_stage text,p_feedback jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_stage not in ('writing','speaking') then raise exception 'INVALID_FEEDBACK_STAGE'; end if;
  update public.exam_mode_sessions
  set stage_progress=jsonb_set(
    coalesce(stage_progress,'{}'::jsonb),
    array[p_stage],
    coalesce(stage_progress->p_stage,'{}'::jsonb)||jsonb_build_object('ai_feedback',p_feedback),
    true
  ),updated_at=now()
  where id=p_session_id and user_id=auth.uid() and status in ('in_progress','awaiting_speaking');
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
end;
$$;

create or replace function public.finish_full_exam(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_set_id uuid;
  v_correct integer;
  v_total integer;
  v_listening_correct integer;
  v_listening_total integer;
  v_reading_correct integer;
  v_reading_total integer;
  v_result jsonb;
begin
  select * into v_session from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid() for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' or v_session.current_stage<>'speaking' then raise exception 'SPEAKING_NOT_ACTIVE'; end if;
  select set_id into v_set_id from public.exam_session_forms where session_id=p_session_id;
  select
    count(*) filter(where q.stage='listening' and (r.response=k.answer or (
      jsonb_typeof(r.response)='string' and jsonb_typeof(k.answer)='string'
      and lower(trim(r.response #>> '{}'))=lower(trim(k.answer #>> '{}'))
    ))),
    count(*) filter(where q.stage='listening'),
    count(*) filter(where q.stage='reading' and (r.response=k.answer or (
      jsonb_typeof(r.response)='string' and jsonb_typeof(k.answer)='string'
      and lower(trim(r.response #>> '{}'))=lower(trim(k.answer #>> '{}'))
    ))),
    count(*) filter(where q.stage='reading')
  into v_listening_correct,v_listening_total,v_reading_correct,v_reading_total
  from public.exam_questions q
  join public.exam_answer_keys k on k.question_id=q.id
  left join public.exam_responses r on r.question_id=q.id and r.session_id=p_session_id
  where q.set_id=v_set_id and q.stage in ('listening','reading');
  v_correct:=coalesce(v_listening_correct,0)+coalesce(v_reading_correct,0);
  v_total:=coalesce(v_listening_total,0)+coalesce(v_reading_total,0);
  v_result:=jsonb_build_object(
    'track',v_session.track,
    'objective_correct',v_correct,
    'objective_total',v_total,
    'objective_percent',case when v_total>0 then round(v_correct::numeric/v_total*100,2) else null end,
    'listening_correct',coalesce(v_listening_correct,0),
    'listening_total',coalesce(v_listening_total,0),
    'reading_correct',coalesce(v_reading_correct,0),
    'reading_total',coalesce(v_reading_total,0),
    'writing_ai_feedback',v_session.stage_progress->'writing'->'ai_feedback',
    'speaking_ai_feedback',v_session.stage_progress->'speaking'->'ai_feedback',
    'ai_status',case when v_session.stage_progress->'writing'->'ai_feedback' is not null and v_session.stage_progress->'speaking'->'ai_feedback' is not null then 'complete' else 'partial' end,
    'completed_at',now()
  );
  update public.exam_mode_sessions
  set status='completed',final_result=v_result,completed_at=now(),stage_deadline=null,updated_at=now()
  where id=p_session_id;
  return v_result;
end;
$$;

revoke all on function public.admin_import_exam_paper(text,text,jsonb,boolean) from public,anon;
revoke all on function public.start_full_exam(text) from public,anon;
revoke all on function public.save_full_exam_response(uuid,uuid,jsonb) from public,anon;
revoke all on function public.advance_full_exam_stage(uuid,boolean) from public,anon;
revoke all on function public.start_full_exam_speaking(uuid) from public,anon;
revoke all on function public.save_full_exam_ai_feedback(uuid,text,jsonb) from public,anon;
revoke all on function public.finish_full_exam(uuid) from public,anon;
grant execute on function public.admin_import_exam_paper(text,text,jsonb,boolean) to authenticated;
grant execute on function public.start_full_exam(text) to authenticated;
grant execute on function public.save_full_exam_response(uuid,uuid,jsonb) to authenticated;
grant execute on function public.advance_full_exam_stage(uuid,boolean) to authenticated;
grant execute on function public.start_full_exam_speaking(uuid) to authenticated;
grant execute on function public.save_full_exam_ai_feedback(uuid,text,jsonb) to authenticated;
grant execute on function public.finish_full_exam(uuid) to authenticated;
