create or replace function public.save_full_exam_ai_feedback_internal(
  p_session_id uuid,
  p_user_id uuid,
  p_stage text,
  p_feedback jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.role() <> 'service_role' then
    raise exception 'SERVICE_ROLE_REQUIRED' using errcode='42501';
  end if;
  if p_stage not in ('writing','speaking') then
    raise exception 'INVALID_FEEDBACK_STAGE' using errcode='22023';
  end if;
  if p_feedback is null or jsonb_typeof(p_feedback)<>'object' then
    raise exception 'INVALID_FEEDBACK' using errcode='22023';
  end if;
  update public.exam_mode_sessions
  set stage_progress=jsonb_set(
        coalesce(stage_progress,'{}'::jsonb),
        array[p_stage],
        coalesce(stage_progress->p_stage,'{}'::jsonb)||jsonb_build_object('ai_feedback',p_feedback),
        true
      ),
      updated_at=now()
  where id=p_session_id
    and user_id=p_user_id
    and status='in_progress'
    and current_stage=p_stage;
  if not found then raise exception 'ACTIVE_EXAM_STAGE_NOT_FOUND' using errcode='P0002'; end if;
end;
$function$;

revoke all on function public.save_full_exam_ai_feedback_internal(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_full_exam_ai_feedback_internal(uuid,uuid,text,jsonb) to service_role;
