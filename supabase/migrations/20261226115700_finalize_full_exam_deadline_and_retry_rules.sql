CREATE OR REPLACE FUNCTION public.start_full_exam_retry(p_source_session_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_source public.exam_mode_sessions%rowtype;
  v_set_id uuid;
  v_new_session uuid;
  v_duration integer;
  v_attempt_number integer;
  v_target_version integer;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(auth.uid()::text, 0)
  );

  select *
    into v_source
  from public.exam_mode_sessions
  where id = p_source_session_id
    and user_id = auth.uid()
    and status = 'completed'
  for share;

  if not found then
    raise exception 'SOURCE_EXAM_NOT_FOUND';
  end if;

  if exists (
    select 1
    from public.exam_mode_sessions
    where user_id = auth.uid()
      and status in ('in_progress', 'awaiting_speaking')
  ) then
    raise exception 'ACTIVE_EXAM_EXISTS';
  end if;

  select s.id,s.version
    into v_set_id,v_target_version
  from public.exam_session_forms f
  join public.exam_question_sets s on s.id=f.set_id
  where f.session_id=p_source_session_id
    and s.status='published'
    and s.track=v_source.track;

  if v_set_id is null then raise exception 'SOURCE_EXAM_BANK_UNAVAILABLE'; end if;

  if v_source.track='CEFR_MULTILEVEL' and v_target_version<54 then
    select id,version into v_set_id,v_target_version
    from public.exam_question_sets
    where track='CEFR_MULTILEVEL' and status='published' and version>=54
    order by version asc limit 1;
    if v_set_id is null then raise exception 'CURRENT_EXAM_BANK_UNAVAILABLE'; end if;
  end if;

  if v_source.track='CEFR_MULTILEVEL' then
    if (select count(*) from public.exam_questions q where q.set_id=v_set_id)<>75 then
      raise exception 'CURRENT_EXAM_BANK_FORMAT_INVALID';
    end if;
  else
    if (select count(*) from public.exam_questions q where q.set_id=v_set_id)<>85 then
      raise exception 'CURRENT_EXAM_BANK_FORMAT_INVALID';
    end if;
  end if;

  v_duration := case
    when v_source.track = 'IELTS' then 1800
    else 2700
  end;

  select pg_catalog.count(*)::integer + 1
    into v_attempt_number
  from public.exam_mode_sessions
  where user_id = auth.uid()
    and track = v_source.track
    and question_set_version = v_target_version
    and status = 'completed';

  insert into public.exam_mode_sessions (
    user_id,
    track,
    ielts_module,
    status,
    current_stage,
    stage_progress,
    started_at,
    stage_started_at,
    stage_deadline,
    question_set_version
  )
  values (
    auth.uid(),
    v_source.track,
    v_source.ielts_module,
    'in_progress',
    'listening',
    pg_catalog.jsonb_build_object(
      'attempt_number', v_attempt_number,
      'retry_of_session_id', p_source_session_id
    ),
    pg_catalog.now(),
    pg_catalog.now(),
    pg_catalog.now() + pg_catalog.make_interval(secs => v_duration),
    v_target_version
  )
  returning id into v_new_session;

  insert into public.exam_session_forms(session_id, set_id)
  values (v_new_session, v_set_id);

  return v_new_session;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.finish_full_exam(p_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_set_id uuid;
  v_correct integer;
  v_total integer;
  v_listening_correct integer;
  v_listening_total integer;
  v_reading_correct integer;
  v_reading_total integer;
  v_listening_score numeric;
  v_reading_score numeric;
  v_writing_score numeric;
  v_speaking_score numeric;
  v_overall_score numeric;
  v_listening_level text;
  v_reading_level text;
  v_writing_level text;
  v_speaking_level text;
  v_overall_level text;
  v_skill_scores jsonb;
  v_result jsonb;
  v_certificate_code text;
  v_score_text text;
begin
  select * into v_session
  from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid()
  for update;

  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' or v_session.current_stage<>'speaking' then
    raise exception 'SPEAKING_NOT_ACTIVE';
  end if;

  select set_id into v_set_id
  from public.exam_session_forms
  where session_id=p_session_id;
  if v_set_id is null then raise exception 'EXAM_FORM_NOT_FOUND'; end if;

  if v_session.stage_progress->'writing'->'ai_feedback' is null
     or v_session.stage_progress->'speaking'->'ai_feedback' is null then
    raise exception 'AI_FEEDBACK_INCOMPLETE';
  end if;

  if exists (
    select 1 from public.exam_questions q
    left join public.exam_responses r
      on r.question_id=q.id and r.session_id=p_session_id
    where q.set_id=v_set_id and q.stage='speaking'
      and (r.question_id is null or jsonb_typeof(r.response)<>'object'
           or nullif(trim(r.response->>'audio_path'),'') is null)
  ) and (v_session.stage_deadline is null or now()<=v_session.stage_deadline)
  then raise exception 'SPEAKING_RESPONSES_INCOMPLETE'; end if;

  select
    count(*) filter(where q.stage='listening' and private.exam_answer_matches(r.response,k.answer) and private.exam_response_within_word_limit(r.response,q.metadata->>'word_limit')),
    count(*) filter(where q.stage='listening'),
    count(*) filter(where q.stage='reading' and private.exam_answer_matches(r.response,k.answer) and private.exam_response_within_word_limit(r.response,q.metadata->>'word_limit')),
    count(*) filter(where q.stage='reading')
  into v_listening_correct,v_listening_total,v_reading_correct,v_reading_total
  from public.exam_questions q
  join public.exam_answer_keys k on k.question_id=q.id
  left join public.exam_responses r on r.question_id=q.id and r.session_id=p_session_id
  where q.set_id=v_set_id and q.stage in ('listening','reading');

  v_correct:=coalesce(v_listening_correct,0)+coalesce(v_reading_correct,0);
  v_total:=coalesce(v_listening_total,0)+coalesce(v_reading_total,0);

  if v_session.track='IELTS' then
    v_listening_score:=case
      when v_listening_correct>=39 then 9 when v_listening_correct>=37 then 8.5
      when v_listening_correct>=35 then 8 when v_listening_correct>=32 then 7.5
      when v_listening_correct>=30 then 7 when v_listening_correct>=26 then 6.5
      when v_listening_correct>=23 then 6 when v_listening_correct>=18 then 5.5
      when v_listening_correct>=16 then 5 when v_listening_correct>=13 then 4.5
      when v_listening_correct>=10 then 4 when v_listening_correct>=8 then 3.5
      when v_listening_correct>=6 then 3 when v_listening_correct>=4 then 2.5 else 2 end;

    v_reading_score:=case
      when v_reading_correct>=39 then 9 when v_reading_correct>=37 then 8.5
      when v_reading_correct>=35 then 8 when v_reading_correct>=33 then 7.5
      when v_reading_correct>=30 then 7 when v_reading_correct>=27 then 6.5
      when v_reading_correct>=23 then 6 when v_reading_correct>=19 then 5.5
      when v_reading_correct>=15 then 5 when v_reading_correct>=13 then 4.5
      when v_reading_correct>=10 then 4 when v_reading_correct>=8 then 3.5
      when v_reading_correct>=6 then 3 when v_reading_correct>=4 then 2.5 else 2 end;

    v_score_text:=coalesce(v_session.stage_progress->'writing'->'ai_feedback'->>'band','');
    if v_score_text ~ '^[0-9](\.[05])?$' and v_score_text::numeric between 0 and 9 then
      v_writing_score:=v_score_text::numeric;
    end if;

    v_score_text:=coalesce(v_session.stage_progress->'speaking'->'ai_feedback'->>'band','');
    if v_score_text ~ '^[0-9](\.[05])?$' and v_score_text::numeric between 0 and 9 then
      v_speaking_score:=v_score_text::numeric;
    end if;

    v_listening_level:='IELTS band';
    v_reading_level:='IELTS band';
    v_writing_level:=case when v_writing_score is null then null else 'IELTS band' end;
    v_speaking_level:=case when v_speaking_score is null then null else 'IELTS band' end;

    if v_listening_score is not null and v_reading_score is not null
      and v_writing_score is not null and v_speaking_score is not null then
      v_overall_score:=round(((v_listening_score+v_reading_score+v_writing_score+v_speaking_score)/4)*2)/2;
    end if;
    v_overall_level:=case when v_overall_score is null then null else 'IELTS overall band' end;
  else
    v_listening_score:=case v_listening_correct
      when 35 then 75 when 34 then 74 when 33 then 72 when 32 then 71 when 31 then 69
      when 30 then 68 when 29 then 66 when 28 then 65 when 27 then 64 when 26 then 62
      when 25 then 61 when 24 then 59 when 23 then 58 when 22 then 57 when 21 then 55
      when 20 then 54 when 19 then 52 when 18 then 51 when 17 then 49 when 16 then 48
      when 15 then 46 when 14 then 44 when 13 then 43 when 12 then 41 when 11 then 40
      when 10 then 38 when 9 then 34 when 8 then 30 when 7 then 27 when 6 then 23
      when 5 then 19 when 4 then 15 when 3 then 11 when 2 then 8 when 1 then 4 else 0 end;

    v_reading_score:=case v_reading_correct
      when 35 then 75 when 34 then 74 when 33 then 72 when 32 then 71 when 31 then 69
      when 30 then 68 when 29 then 66 when 28 then 65 when 27 then 64 when 26 then 62
      when 25 then 61 when 24 then 59 when 23 then 58 when 22 then 57 when 21 then 55
      when 20 then 54 when 19 then 52 when 18 then 51 when 17 then 49 when 16 then 48
      when 15 then 46 when 14 then 44 when 13 then 43 when 12 then 41 when 11 then 40
      when 10 then 38 when 9 then 34 when 8 then 30 when 7 then 27 when 6 then 23
      when 5 then 19 when 4 then 15 when 3 then 11 when 2 then 8 when 1 then 4 else 0 end;

    v_score_text:=coalesce(v_session.stage_progress->'writing'->'ai_feedback'->>'score','');
    if v_score_text ~ '^[0-9]{1,2}$' then
      v_writing_score:=least(75,greatest(0,v_score_text::numeric));
    end if;

    v_score_text:=coalesce(v_session.stage_progress->'speaking'->'ai_feedback'->>'score','');
    if v_score_text ~ '^[0-9]{1,2}$' then
      v_speaking_score:=least(75,greatest(0,v_score_text::numeric));
    end if;

    v_listening_level:=case when v_listening_score>=65 then 'C1' when v_listening_score>=51 then 'B2' when v_listening_score>=38 then 'B1' else 'B1 dan past' end;
    v_reading_level:=case when v_reading_score>=65 then 'C1' when v_reading_score>=51 then 'B2' when v_reading_score>=38 then 'B1' else 'B1 dan past' end;
    v_writing_level:=case when v_writing_score is null then null when v_writing_score>=65 then 'C1' when v_writing_score>=51 then 'B2' when v_writing_score>=38 then 'B1' else 'B1 dan past' end;
    v_speaking_level:=case when v_speaking_score is null then null when v_speaking_score>=65 then 'C1' when v_speaking_score>=51 then 'B2' when v_speaking_score>=38 then 'B1' else 'B1 dan past' end;

    if v_listening_score is not null and v_reading_score is not null
      and v_writing_score is not null and v_speaking_score is not null then
      v_overall_score:=round((v_listening_score+v_reading_score+v_writing_score+v_speaking_score)/4);
    end if;
    v_overall_level:=case when v_overall_score is null then null when v_overall_score>=65 then 'C1' when v_overall_score>=51 then 'B2' when v_overall_score>=38 then 'B1' else 'B1 dan past' end;
  end if;

  if v_writing_score is null or v_speaking_score is null then
    raise exception 'AI_FEEDBACK_SCORE_MISSING';
  end if;

  v_skill_scores:=jsonb_build_array(v_listening_score,v_reading_score,v_writing_score,v_speaking_score);
  v_certificate_code:=coalesce(v_session.certificate_code,upper(substr(replace(pg_catalog.gen_random_uuid()::text,'-',''),1,12)));

  v_result:=jsonb_build_object(
    'track',v_session.track,
    'objective_correct',v_correct,
    'objective_total',v_total,
    'objective_percent',case when v_total>0 then round(v_correct::numeric/v_total*100,2) else null end,
    'listening_correct',coalesce(v_listening_correct,0),
    'listening_total',coalesce(v_listening_total,0),
    'reading_correct',coalesce(v_reading_correct,0),
    'reading_total',coalesce(v_reading_total,0),
    'listening_score',v_listening_score,
    'reading_score',v_reading_score,
    'writing_score',v_writing_score,
    'speaking_score',v_speaking_score,
    'listening_level',v_listening_level,
    'reading_level',v_reading_level,
    'writing_level',v_writing_level,
    'speaking_level',v_speaking_level,
    'skill_scores',v_skill_scores,
    'overall_score',v_overall_score,
    'overall_level',v_overall_level,
    'writing_ai_feedback',v_session.stage_progress->'writing'->'ai_feedback',
    'speaking_ai_feedback',v_session.stage_progress->'speaking'->'ai_feedback',
    'ai_status',case when v_writing_score is not null and v_speaking_score is not null then 'complete' else 'partial' end,
    'completed_at',now(),
    'certificate_code',v_certificate_code
  );

  update public.exam_mode_sessions
  set status='completed',
      final_result=v_result,
      certificate_code=v_certificate_code,
      completed_at=now(),
      stage_deadline=null,
      updated_at=now()
  where id=p_session_id;

  return v_result;
end;
$function$
;