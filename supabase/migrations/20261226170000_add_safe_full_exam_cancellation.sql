-- Let a learner release an unfinished full-exam session without corrupting completed results.
-- In-progress sessions can be cancelled only after their stage deadline; deferred Speaking can be cancelled at any time.
create or replace function public.cancel_full_exam(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.exam_mode_sessions%rowtype;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_session
  from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid()
  for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status='awaiting_speaking' then
    null;
  elsif v_session.status='in_progress' then
    if v_session.stage_deadline is null or now()<=v_session.stage_deadline+interval '5 seconds' then
      raise exception 'EXAM_STAGE_NOT_EXPIRED';
    end if;
  else
    raise exception 'EXAM_NOT_CANCELLABLE';
  end if;
  update public.exam_mode_sessions
  set status='cancelled',
      stage_deadline=null,
      updated_at=now(),
      stage_progress=coalesce(stage_progress,'{}'::jsonb)||jsonb_build_object('cancelled_at',now(),'cancel_reason','learner_cancelled')
  where id=p_session_id;
end;
$function$;

revoke all on function public.cancel_full_exam(uuid) from public,anon;
grant execute on function public.cancel_full_exam(uuid) to authenticated;
