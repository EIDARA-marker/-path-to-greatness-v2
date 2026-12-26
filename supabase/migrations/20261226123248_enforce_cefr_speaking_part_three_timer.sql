CREATE OR REPLACE FUNCTION public.full_exam_speaking_task_timer(p_session_id uuid, p_question_id uuid, p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_set_id uuid;
  v_part_number integer;
  v_progress jsonb;
  v_timers jsonb;
  v_timer jsonb;
  v_phase text;
  v_deadline timestamptz;
  v_seconds integer;
  v_now timestamptz:=now();
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_action not in ('sync','start','recording_start') then raise exception 'INVALID_TIMER_ACTION'; end if;
  select * into v_session
  from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid()
  for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' or v_session.current_stage<>'speaking' then
    raise exception 'SPEAKING_STAGE_NOT_ACTIVE';
  end if;
  if v_session.stage_deadline is null or v_now>v_session.stage_deadline then
    raise exception 'SPEAKING_STAGE_TIME_EXPIRED';
  end if;
  select set_id into v_set_id from public.exam_session_forms where session_id=p_session_id;
  select part_number into v_part_number
  from public.exam_questions
  where id=p_question_id and set_id=v_set_id and stage='speaking';
  if not found then raise exception 'QUESTION_NOT_IN_ASSIGNED_PAPER'; end if;
  if v_part_number<>2 and not (v_session.track='CEFR_MULTILEVEL' and v_part_number=3) then
    raise exception 'TIMER_NOT_REQUIRED_FOR_THIS_TASK';
  end if;

  v_progress:=coalesce(v_session.stage_progress,'{}'::jsonb);
  if jsonb_typeof(v_progress->'speaking') is distinct from 'object' then
    v_progress:=jsonb_set(v_progress,'{speaking}','{}'::jsonb,true);
  end if;
  v_timers:=coalesce(v_progress #> '{speaking,task_timers}','{}'::jsonb);
  v_timer:=v_timers->p_question_id::text;

  if v_timer is null then
    if p_action='recording_start' then raise exception 'SPEAKING_PREPARATION_NOT_STARTED'; end if;
    if p_action='start' then
      v_phase:='prep';
      v_deadline:=v_now+interval '60 seconds';
      v_timer:=jsonb_build_object('phase',v_phase,'deadline',v_deadline);
      v_timers:=v_timers||jsonb_build_object(p_question_id::text,v_timer);
      v_progress:=jsonb_set(v_progress,'{speaking,task_timers}',v_timers,true);
      update public.exam_mode_sessions set stage_progress=v_progress,updated_at=v_now where id=p_session_id;
    else
      return jsonb_build_object('phase','ready','seconds',60,'deadline',null);
    end if;
  else
    v_phase:=coalesce(v_timer->>'phase','ready');
    v_deadline:=nullif(v_timer->>'deadline','')::timestamptz;
    if v_phase='prep' and v_deadline is not null and v_now>=v_deadline then
      v_phase:='answer';
      v_deadline:=v_now+interval '120 seconds';
      v_timer:=v_timer||jsonb_build_object('phase','answer','deadline',v_deadline,'answer_deadline',v_deadline);
      v_timers:=v_timers||jsonb_build_object(p_question_id::text,v_timer);
      v_progress:=jsonb_set(v_progress,'{speaking,task_timers}',v_timers,true);
      update public.exam_mode_sessions set stage_progress=v_progress,updated_at=v_now where id=p_session_id;
    elsif v_phase='answer' and v_deadline is not null and v_now>=v_deadline then
      v_phase:='done';
      v_timer:=v_timer||jsonb_build_object('phase','done','deadline',null);
      v_timers:=v_timers||jsonb_build_object(p_question_id::text,v_timer);
      v_progress:=jsonb_set(v_progress,'{speaking,task_timers}',v_timers,true);
      update public.exam_mode_sessions set stage_progress=v_progress,updated_at=v_now where id=p_session_id;
      v_deadline:=null;
    end if;
    if p_action='recording_start' then
      if v_phase<>'answer' or v_deadline is null or v_now>=v_deadline then
        raise exception 'SPEAKING_ANSWER_TIME_EXPIRED';
      end if;
      v_timer:=v_timer||jsonb_build_object('recording_started_at',v_now);
      v_timers:=v_timers||jsonb_build_object(p_question_id::text,v_timer);
      v_progress:=jsonb_set(v_progress,'{speaking,task_timers}',v_timers,true);
      update public.exam_mode_sessions set stage_progress=v_progress,updated_at=v_now where id=p_session_id;
    end if;
  end if;

  if v_phase='ready' then v_seconds:=60;
  elsif v_phase in ('prep','answer') and v_deadline is not null then
    v_seconds:=greatest(0,ceil(extract(epoch from v_deadline-v_now))::integer);
  else v_seconds:=0;
  end if;
  return jsonb_build_object('phase',v_phase,'seconds',v_seconds,'deadline',v_deadline);
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_full_exam_response(p_session_id uuid, p_question_id uuid, p_response jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_stage text;
  v_part_number integer;
  v_set_id uuid;
  v_timer jsonb;
begin
  select * into v_session from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid() for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if v_session.stage_deadline is null or now()>v_session.stage_deadline+interval '5 seconds' then
    raise exception 'STAGE_TIME_EXPIRED';
  end if;
  select f.set_id into v_set_id from public.exam_session_forms f where f.session_id=p_session_id;
  select q.stage,q.part_number into v_stage,v_part_number from public.exam_questions q where q.id=p_question_id and q.set_id=v_set_id;
  if not found then raise exception 'QUESTION_NOT_IN_ASSIGNED_PAPER'; end if;
  if v_stage<>v_session.current_stage then raise exception 'QUESTION_NOT_IN_CURRENT_STAGE'; end if;
  if v_stage='speaking' and (
    v_part_number=2 or (v_session.track='CEFR_MULTILEVEL' and v_part_number=3)
  ) then
    v_timer:=v_session.stage_progress #> array['speaking','task_timers',p_question_id::text];
    if v_timer is null
       or nullif(v_timer->>'recording_started_at','') is null
       or nullif(v_timer->>'answer_deadline','') is null
       or (v_timer->>'recording_started_at')::timestamptz>(v_timer->>'answer_deadline')::timestamptz
    then raise exception 'SPEAKING_RECORDING_OUTSIDE_TIMED_WINDOW'; end if;
  end if;
  insert into public.exam_responses(session_id,question_id,user_id,response,saved_at)
  values(p_session_id,p_question_id,auth.uid(),p_response,now())
  on conflict(session_id,question_id) do update set response=excluded.response,saved_at=now();
end;
$function$;
