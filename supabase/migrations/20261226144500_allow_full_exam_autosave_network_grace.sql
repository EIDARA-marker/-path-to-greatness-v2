-- Preserve last-moment autosaves that reach Postgres just after the exam deadline.
-- The five-second window covers only in-flight debounced writes; the client closes input at the deadline.
create or replace function public.save_full_exam_response(p_session_id uuid, p_question_id uuid, p_response jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_stage text;
  v_set_id uuid;
begin
  select * into v_session from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid() for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if v_session.stage_deadline is null or now()>v_session.stage_deadline+interval '5 seconds' then
    raise exception 'STAGE_TIME_EXPIRED';
  end if;
  select f.set_id into v_set_id from public.exam_session_forms f where f.session_id=p_session_id;
  select q.stage into v_stage from public.exam_questions q where q.id=p_question_id and q.set_id=v_set_id;
  if not found then raise exception 'QUESTION_NOT_IN_ASSIGNED_PAPER'; end if;
  if v_stage<>v_session.current_stage then raise exception 'QUESTION_NOT_IN_CURRENT_STAGE'; end if;
  insert into public.exam_responses(session_id,question_id,user_id,response,saved_at)
  values(p_session_id,p_question_id,auth.uid(),p_response,now())
  on conflict(session_id,question_id) do update set response=excluded.response,saved_at=now();
end;
$function$;
