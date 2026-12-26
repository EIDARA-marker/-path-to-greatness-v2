-- Enforce Listening replay limits in the database so refreshing the page cannot reset them.
create or replace function public.consume_full_exam_listening_play(p_session_id uuid,p_part_number integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_set_id uuid;
  v_limit integer;
  v_part_count integer;
  v_used integer;
  v_audio_plays jsonb;
  v_progress jsonb;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_session
  from public.exam_mode_sessions
  where id=p_session_id and user_id=auth.uid()
  for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status<>'in_progress' or v_session.current_stage<>'listening' then
    raise exception 'LISTENING_NOT_ACTIVE';
  end if;
  if v_session.stage_deadline is null or now()>v_session.stage_deadline then
    raise exception 'STAGE_TIME_EXPIRED';
  end if;
  if v_session.track='CEFR_MULTILEVEL' then
    v_limit:=2;
    v_part_count:=6;
  else
    v_limit:=1;
    v_part_count:=4;
  end if;
  if p_part_number<1 or p_part_number>v_part_count then
    raise exception 'INVALID_LISTENING_PART';
  end if;
  select set_id into v_set_id from public.exam_session_forms where session_id=p_session_id;
  if not exists(select 1 from public.exam_questions where set_id=v_set_id and stage='listening' and part_number=p_part_number) then
    raise exception 'LISTENING_PART_NOT_IN_PAPER';
  end if;
  v_progress:=coalesce(v_session.stage_progress,'{}'::jsonb);
  v_audio_plays:=coalesce(v_progress->'listening'->'audio_plays','{}'::jsonb);
  v_used:=coalesce(nullif(v_audio_plays->>p_part_number::text,'')::integer,0);
  if v_used>=v_limit then raise exception 'AUDIO_PLAY_LIMIT_REACHED'; end if;
  v_used:=v_used+1;
  v_audio_plays:=v_audio_plays||jsonb_build_object(p_part_number::text,v_used);
  v_progress:=jsonb_set(v_progress,'{listening,audio_plays}',v_audio_plays,true);
  update public.exam_mode_sessions
  set stage_progress=v_progress,updated_at=now()
  where id=p_session_id;
  return v_used;
end;
$function$;

revoke all on function public.consume_full_exam_listening_play(uuid,integer) from public,anon;
grant execute on function public.consume_full_exam_listening_play(uuid,integer) to authenticated;
