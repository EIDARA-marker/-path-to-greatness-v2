-- Serialize simultaneous exam-start requests per user to prevent duplicate active sessions.
create or replace function public.start_full_exam(p_track text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_module text;
  v_set public.exam_question_sets%rowtype;
  v_session uuid;
  v_expected integer[];
  v_parts integer[];
  v_duration integer := 2700;
  v_required_audio_parts integer;
  v_required_version integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,0));
  if p_track not in ('CEFR_MULTILEVEL','IELTS') then raise exception 'INVALID_TRACK'; end if;
  v_module := case when p_track='IELTS' then 'ACADEMIC' else null end;
  if exists(
    select 1 from public.exam_mode_sessions s
    where s.user_id=auth.uid() and s.status in ('in_progress','awaiting_speaking')
  ) then
    raise exception 'ACTIVE_EXAM_EXISTS';
  end if;

  if p_track='CEFR_MULTILEVEL' then
    v_expected:=array[35,35,3,3];
    v_parts:=array[6,5,2,3];
    v_duration:=2700;
    v_required_audio_parts:=6;
    v_required_version:=53;
  else
    v_expected:=array[40,40,2,3];
    v_parts:=array[4,3,2,3];
    v_duration:=1800;
    v_required_audio_parts:=4;
    v_required_version:=53;
  end if;

  select s.* into v_set
  from public.exam_question_sets s
  where s.track=p_track
    and s.ielts_module is not distinct from v_module
    and s.status='published'
    and s.version>=v_required_version
    and (
      select array[
        count(*) filter(where q.stage='listening')::integer,
        count(*) filter(where q.stage='reading')::integer,
        count(*) filter(where q.stage='writing')::integer,
        count(*) filter(where q.stage='speaking')::integer
      ]
      from public.exam_questions q where q.set_id=s.id
    )=v_expected
    and (select count(distinct q.part_number) from public.exam_questions q where q.set_id=s.id and q.stage='listening')=v_parts[1]
    and (select count(distinct q.part_number) from public.exam_questions q where q.set_id=s.id and q.stage='reading')=v_parts[2]
    and (select count(distinct q.part_number) from public.exam_questions q where q.set_id=s.id and q.stage='writing')=v_parts[3]
    and (select count(distinct q.part_number) from public.exam_questions q where q.set_id=s.id and q.stage='speaking')=v_parts[4]
    and (select count(*) from public.exam_listening_scripts a where a.set_id=s.id)=v_required_audio_parts
    and not exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=s.id and q.stage in ('listening','reading') and k.question_id is null
    )
    and not exists(
      select 1 from public.exam_questions q
      where q.set_id=s.id and q.stage='listening' and coalesce(q.stimulus,'')=''
    )
    and not exists(
      select 1 from public.exam_mode_sessions done
      where done.user_id=auth.uid()
        and done.track=p_track
        and done.status='completed'
        and done.question_set_version=s.version
    )
  order by s.version asc
  limit 1;

  if not found then
    if exists(
      select 1 from public.exam_question_sets s
      where s.track=p_track
        and s.ielts_module is not distinct from v_module
        and s.status='published'
        and s.version>=v_required_version
    ) then
      raise exception 'ALL_VARIANTS_COMPLETED';
    end if;
    raise exception 'NO_PUBLISHED_EXAM_BANK';
  end if;

  insert into public.exam_mode_sessions(
    user_id,track,ielts_module,status,current_stage,stage_progress,
    started_at,stage_started_at,stage_deadline,question_set_version
  )
  values(
    auth.uid(),p_track,v_module,'in_progress','listening','{}'::jsonb,
    now(),now(),now()+make_interval(secs=>v_duration),v_set.version
  )
  returning id into v_session;

  insert into public.exam_session_forms(session_id,set_id)
  values(v_session,v_set.id);

  return v_session;
end;
$function$;
