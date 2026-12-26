-- Redact private Listening scripts from published question metadata and enforce sequential parts.
CREATE OR REPLACE FUNCTION private.prevent_published_exam_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if v_status='published' then
    if tg_table_name='exam_questions' and tg_op='UPDATE'
       and (to_jsonb(new)-'metadata')=(to_jsonb(old)-'metadata')
       and (coalesce(old.metadata,'{}'::jsonb) ? 'audio_turns')
       and not (coalesce(new.metadata,'{}'::jsonb) ? 'audio_turns')
       and (coalesce(new.metadata,'{}'::jsonb)-'part_title'-'part_instructions')
           =(coalesce(old.metadata,'{}'::jsonb)-'audio_turns'-'part_title'-'part_instructions')
    then return new; end if;
    raise exception 'PUBLISHED_EXAM_SET_IMMUTABLE';
  end if;
  if tg_op='DELETE' then return old; else return new; end if;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.consume_full_exam_listening_play(p_session_id uuid, p_part_number integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session public.exam_mode_sessions%rowtype;
  v_set_id uuid;
  v_limit integer;
  v_part_count integer;
  v_used integer;
  v_current_part integer;
  v_next_part integer;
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
  v_current_part:=coalesce(nullif(v_progress #>> '{listening,current_part}','')::integer,1);
  if p_part_number<>v_current_part then raise exception 'LISTENING_PART_NOT_CURRENT'; end if;
  v_audio_plays:=coalesce(v_progress->'listening'->'audio_plays','{}'::jsonb);
  v_used:=coalesce(nullif(v_audio_plays->>p_part_number::text,'')::integer,0);
  if v_used>=v_limit then raise exception 'AUDIO_PLAY_LIMIT_REACHED'; end if;
  v_used:=v_used+1;
  v_audio_plays:=v_audio_plays||jsonb_build_object(p_part_number::text,v_used);
  v_progress:=jsonb_set(v_progress,'{listening,audio_plays}',v_audio_plays,true);
  v_next_part:=case when v_used>=v_limit and p_part_number<v_part_count then p_part_number+1 else p_part_number end;
  v_progress:=jsonb_set(v_progress,'{listening,current_part}',to_jsonb(v_next_part),true);
  update public.exam_mode_sessions
  set stage_progress=v_progress,updated_at=now()
  where id=p_session_id;
  return v_used;
end;
$function$
;

drop policy if exists exam_listening_scripts_learner_read_assigned on public.exam_listening_scripts;
drop policy if exists exam_listening_scripts_admin_read on public.exam_listening_scripts;
create policy exam_listening_scripts_admin_read
on public.exam_listening_scripts
for select
to authenticated
using (private.is_admin((select auth.uid())));

update public.exam_questions q
set metadata=(coalesce(q.metadata,'{}'::jsonb)-'audio_turns')
  || jsonb_build_object('part_title',s.part_title,'part_instructions',s.part_instructions)
from public.exam_listening_scripts s
where q.set_id=s.set_id and q.stage='listening' and q.part_number=s.part_number
  and coalesce(q.metadata,'{}'::jsonb) ? 'audio_turns';

drop policy if exists exam_questions_learner_read_assigned on public.exam_questions;
create policy exam_questions_learner_read_assigned
on public.exam_questions
for select
to authenticated
using (
  private.is_admin((select auth.uid()))
  or exists (
    select 1
    from public.exam_session_forms f
    join public.exam_mode_sessions s on s.id=f.session_id
    where f.set_id=exam_questions.set_id
      and s.user_id=(select auth.uid())
      and s.status='in_progress'
      and s.current_stage=exam_questions.stage
      and (
        exam_questions.stage<>'listening'
        or exam_questions.part_number=coalesce(nullif(s.stage_progress #>> '{listening,current_part}','')::integer,1)
      )
  )
);

update public.exam_mode_sessions s
set stage_progress=jsonb_set(
  coalesce(s.stage_progress,'{}'::jsonb),
  '{listening}',
  coalesce(s.stage_progress->'listening','{}'::jsonb)||jsonb_build_object(
    'current_part',
    coalesce((
      select min(p)
      from generate_series(1,case when s.track='CEFR_MULTILEVEL' then 6 else 4 end) p
      where coalesce(nullif(s.stage_progress #>> array['listening','audio_plays',p::text],'')::integer,0)
        < case when s.track='CEFR_MULTILEVEL' then 2 else 1 end
    ),case when s.track='CEFR_MULTILEVEL' then 6 else 4 end)
  ),
  true
)
where s.status='in_progress' and s.current_stage='listening'
  and not (coalesce(s.stage_progress->'listening','{}'::jsonb) ? 'current_part');
