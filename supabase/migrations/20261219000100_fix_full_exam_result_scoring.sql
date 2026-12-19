-- Fix full-exam reports: include objective scores and AI-estimated Writing/Speaking scores.
-- Scores remain platform estimates, not official IELTS/CEFR certificates.

create or replace function private.cefr_objective_score(p_correct integer)
returns integer
language sql
immutable
set search_path = ''
as $function$
  select (array[
    0,4,8,11,15,19,23,27,30,34,38,40,41,43,44,46,48,49,
    51,52,54,55,57,58,59,61,62,64,65,66,68,69,71,72,74,75
  ])[greatest(0,least(35,coalesce(p_correct,0)))+1];
$function$;

create or replace function private.ielts_listening_band(p_correct integer)
returns numeric
language sql
immutable
set search_path = ''
as $function$
  select case greatest(0,least(40,coalesce(p_correct,0)))
    when 40 then 9::numeric
    when 39 then 9::numeric
    when 38 then 8.5 when 37 then 8.5
    when 36 then 8 when 35 then 8
    when 34 then 7.5 when 33 then 7.5 when 32 then 7.5
    when 31 then 7 when 30 then 7
    when 29 then 6.5 when 28 then 6.5 when 27 then 6.5 when 26 then 6.5
    when 25 then 6 when 24 then 6 when 23 then 6
    when 22 then 5.5 when 21 then 5.5 when 20 then 5.5 when 19 then 5.5 when 18 then 5.5
    when 17 then 5 when 16 then 5
    when 15 then 4.5 when 14 then 4.5 when 13 then 4.5
    when 12 then 4 when 11 then 4 when 10 then 4
    when 9 then 3.5 when 8 then 3.5
    when 7 then 3 when 6 then 3
    when 5 then 2.5 when 4 then 2.5
    else 2
  end;
$function$;

create or replace function private.ielts_reading_band(p_correct integer)
returns numeric
language sql
immutable
set search_path = ''
as $function$
  select case greatest(0,least(40,coalesce(p_correct,0)))
    when 40 then 9::numeric
    when 39 then 9::numeric
    when 38 then 8.5 when 37 then 8.5
    when 36 then 8 when 35 then 8
    when 34 then 7.5 when 33 then 7.5
    when 32 then 7 when 31 then 7 when 30 then 7
    when 29 then 6.5 when 28 then 6.5 when 27 then 6.5
    when 26 then 6 when 25 then 6 when 24 then 6 when 23 then 6
    when 22 then 5.5 when 21 then 5.5 when 20 then 5.5 when 19 then 5.5
    when 18 then 5 when 17 then 5 when 16 then 5 when 15 then 5
    when 14 then 4.5 when 13 then 4.5
    when 12 then 4 when 11 then 4 when 10 then 4
    when 9 then 3.5 when 8 then 3.5
    when 7 then 3 when 6 then 3
    when 5 then 2.5 when 4 then 2.5
    else 2
  end;
$function$;

create or replace function private.exam_answer_matches(p_response jsonb,p_answer jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_response text[];
  v_answer text[];
begin
  if p_response is null or p_answer is null or p_response='null'::jsonb or p_answer='null'::jsonb then
    return false;
  end if;
  if jsonb_typeof(p_response)='array' and jsonb_typeof(p_answer)='array' then
    select coalesce(array_agg(lower(trim(value)) order by lower(trim(value))),array[]::text[])
      into v_response from jsonb_array_elements_text(p_response);
    select coalesce(array_agg(lower(trim(value)) order by lower(trim(value))),array[]::text[])
      into v_answer from jsonb_array_elements_text(p_answer);
    return v_response=v_answer;
  end if;
  if jsonb_typeof(p_response)='string' and jsonb_typeof(p_answer)='string' then
    return regexp_replace(lower(trim(p_response #>> '{}')),'[[:space:]]+',' ','g')
      = regexp_replace(lower(trim(p_answer #>> '{}')),'[[:space:]]+',' ','g');
  end if;
  return p_response=p_answer;
end;
$function$;

create or replace function public.finish_full_exam(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_set_id uuid;
  v_listening_correct integer := 0;
  v_listening_total integer := 0;
  v_reading_correct integer := 0;
  v_reading_total integer := 0;
  v_listening_score numeric;
  v_reading_score numeric;
  v_writing_score numeric;
  v_speaking_score numeric;
  v_overall numeric;
  v_writing_feedback jsonb;
  v_speaking_feedback jsonb;
  v_result jsonb;
  v_is_cefr boolean;
begin
  select * into v_session
  from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid()
  for update;

  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' or v_session.current_stage<>'speaking' then
    raise exception 'SPEAKING_NOT_ACTIVE';
  end if;
  if v_session.stage_deadline is not null and now()>v_session.stage_deadline then
    -- Allow completion at/after the deadline; the server still finalizes the recorded responses.
    null;
  end if;

  select set_id into v_set_id
  from public.exam_session_forms
  where session_id=p_session_id;

  select
    count(*) filter(where q.stage='listening' and (
      r.response=k.answer or (
        jsonb_typeof(r.response)='string' and jsonb_typeof(k.answer)='string'
        and lower(trim(r.response #>> '{}'))=lower(trim(k.answer #>> '{}'))
      )
    )),
    count(*) filter(where q.stage='listening'),
    count(*) filter(where q.stage='reading' and (
      r.response=k.answer or (
        jsonb_typeof(r.response)='string' and jsonb_typeof(k.answer)='string'
        and lower(trim(r.response #>> '{}'))=lower(trim(k.answer #>> '{}'))
      )
    )),
    count(*) filter(where q.stage='reading')
  into v_listening_correct,v_listening_total,v_reading_correct,v_reading_total
  from public.exam_questions q
  join public.exam_answer_keys k on k.question_id=q.id
  left join public.exam_responses r on r.question_id=q.id and r.session_id=p_session_id
  where q.set_id=v_set_id and q.stage in ('listening','reading');

  v_is_cefr := v_session.track='CEFR_MULTILEVEL';
  if v_is_cefr then
    v_listening_score := private.cefr_objective_score(v_listening_correct);
    v_reading_score := private.cefr_objective_score(v_reading_correct);
  else
    v_listening_score := private.ielts_listening_band(v_listening_correct);
    v_reading_score := private.ielts_reading_band(v_reading_correct);
  end if;

  v_writing_feedback := v_session.stage_progress->'writing'->'ai_feedback';
  v_speaking_feedback := v_session.stage_progress->'speaking'->'ai_feedback';

  if v_is_cefr then
    if coalesce(v_writing_feedback->>'score','') ~ '^([0-9]+)(\\.[0-9]+)?$' then
      v_writing_score := greatest(0,least(75,(v_writing_feedback->>'score')::numeric));
    end if;
    if coalesce(v_speaking_feedback->>'score','') ~ '^([0-9]+)(\\.[0-9]+)?$' then
      v_speaking_score := greatest(0,least(75,(v_speaking_feedback->>'score')::numeric));
    end if;
  else
    if coalesce(v_writing_feedback->>'band','') ~ '^[0-9](\\.5)?$' then
      v_writing_score := greatest(0,least(9,(v_writing_feedback->>'band')::numeric));
    end if;
    if coalesce(v_speaking_feedback->>'band','') ~ '^[0-9](\\.5)?$' then
      v_speaking_score := greatest(0,least(9,(v_speaking_feedback->>'band')::numeric));
    end if;
  end if;

  if v_writing_score is not null and v_speaking_score is not null then
    v_overall := (v_listening_score+v_reading_score+v_writing_score+v_speaking_score)/4;
    if not v_is_cefr then v_overall := round(v_overall*2)/2; else v_overall := round(v_overall); end if;
  end if;

  v_result := jsonb_build_object(
    'track',v_session.track,
    'objective_correct',coalesce(v_listening_correct,0)+coalesce(v_reading_correct,0),
    'objective_total',coalesce(v_listening_total,0)+coalesce(v_reading_total,0),
    'objective_percent',case
      when coalesce(v_listening_total,0)+coalesce(v_reading_total,0)>0
      then round(((coalesce(v_listening_correct,0)+coalesce(v_reading_correct,0))::numeric
        /(v_listening_total+v_reading_total))*100,2)
      else null end,
    'listening_correct',coalesce(v_listening_correct,0),
    'listening_total',coalesce(v_listening_total,0),
    'reading_correct',coalesce(v_reading_correct,0),
    'reading_total',coalesce(v_reading_total,0),
    'listening_score',v_listening_score,
    'reading_score',v_reading_score,
    'writing_score',v_writing_score,
    'speaking_score',v_speaking_score,
    'skill_scores',jsonb_build_array(v_listening_score,v_reading_score,v_writing_score,v_speaking_score),
    'overall_score',v_overall,
    'listening_level',case when v_is_cefr then
      case when v_listening_score>=65 then 'C1' when v_listening_score>=51 then 'B2' when v_listening_score>=38 then 'B1' else 'Below B1' end
      else 'IELTS band' end,
    'reading_level',case when v_is_cefr then
      case when v_reading_score>=65 then 'C1' when v_reading_score>=51 then 'B2' when v_reading_score>=38 then 'B1' else 'Below B1' end
      else 'IELTS band' end,
    'writing_level',case when v_writing_score is null then null when v_is_cefr then
      case when v_writing_score>=65 then 'C1' when v_writing_score>=51 then 'B2' when v_writing_score>=38 then 'B1' else 'Below B1' end
      else 'IELTS band' end,
    'speaking_level',case when v_speaking_score is null then null when v_is_cefr then
      case when v_speaking_score>=65 then 'C1' when v_speaking_score>=51 then 'B2' when v_speaking_score>=38 then 'B1' else 'Below B1' end
      else 'IELTS band' end,
    'overall_level',case when v_overall is null then 'AI assessment incomplete' when v_is_cefr then
      case when v_overall>=65 then 'C1' when v_overall>=51 then 'B2' when v_overall>=38 then 'B1' else 'Below B1' end
      else 'IELTS overall band' end,
    'writing_ai_feedback',v_writing_feedback,
    'speaking_ai_feedback',v_speaking_feedback,
    'ai_status',case when v_writing_score is not null and v_speaking_score is not null then 'complete' else 'partial' end,
    'completed_at',now()
  );

  update public.exam_mode_sessions
  set status='completed',final_result=v_result,completed_at=now(),stage_deadline=null,updated_at=now()
  where id=p_session_id;

  return v_result;
end;
$function$;

revoke all on function public.finish_full_exam(uuid) from public,anon;
grant execute on function public.finish_full_exam(uuid) to authenticated;
