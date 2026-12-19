-- CEFR Multilevel v51: correct the Speaking task prompts, remove
-- unrelated duplicate stimuli, and store readable line breaks.

do $cefr_v51$
declare
  v_source uuid;
  v_new uuid;
begin
  select id into v_source
  from public.exam_question_sets
  where track='CEFR_MULTILEVEL' and version=50 and status='published'
  limit 1;

  if v_source is null then
    raise exception 'CEFR_V50_SOURCE_BANK_NOT_FOUND';
  end if;

  if exists(
    select 1 from public.exam_question_sets
    where track='CEFR_MULTILEVEL' and version=51
  ) then
    raise exception 'CEFR_V51_ALREADY_EXISTS';
  end if;

  insert into public.exam_question_sets(
    track,ielts_module,level,version,title,status,published_at
  )
  select track,ielts_module,level,51,
    'CEFR Multilevel Full Exam · v51 — Speaking format corrected',
    'draft',null
  from public.exam_question_sets
  where id=v_source
  returning id into v_new;

  insert into public.exam_listening_scripts(
    set_id,part_number,part_title,part_instructions,audio_turns
  )
  select v_new,part_number,part_title,part_instructions,audio_turns
  from public.exam_listening_scripts
  where set_id=v_source;

  insert into public.exam_questions(
    set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
  )
  select v_new,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
  from public.exam_questions
  where set_id=v_source;

  insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
  select new_q.id,old_key.answer,old_key.explanation,old_key.scoring_rubric
  from public.exam_questions new_q
  join public.exam_questions old_q
    on old_q.set_id=v_source
   and old_q.stage=new_q.stage
   and old_q.sequence_number=new_q.sequence_number
  join public.exam_answer_keys old_key on old_key.question_id=old_q.id
  where new_q.set_id=v_new;

  update public.exam_questions
  set prompt=$part1$PART 1.1 — PERSONAL QUESTIONS (A1–A2)
Answer each question briefly. Speak naturally.
1. Please tell me about your best friend.
2. What do you like doing in your free time?
3. Tell me about the place where you live.

PART 1.2 — COMPARING TWO PICTURES (B1)
Look at the two pictures shown.
4. Describe what is happening in each picture.
5. What are the advantages of studying in a library rather than at home?
6. Why do some learners prefer studying online?$part1$,
      stimulus=null,
      metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
        'task_label','Parts 1.1 and 1.2 — Personal questions and picture comparison'
      )
  where set_id=v_new and stage='speaking' and part_number=1;

  update public.exam_questions
  set prompt=$part2$PART 2 — DEVELOPING AN ARGUMENT (B2)
Topic: Learning through community projects.

1. What can young people learn by taking part in community projects?
2. What difficulties might organisers and participants face?
3. Should schools make community projects a regular part of education?

You have 1 minute to prepare. Speak for up to 2 minutes and support your ideas with examples.$part2$,
      stimulus=null,
      metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
        'task_label','Part 2 — B2 discussion',
        'prep_seconds',60,
        'answer_seconds',120
      )
  where set_id=v_new and stage='speaking' and part_number=2;

  update public.exam_questions
  set prompt=$part3$PART 3 — BALANCED ARGUMENT (C1)
Statement: Online education can provide the same quality of learning as face-to-face education.

Arguments in favour:
• Flexible access for learners.
• A wider choice of courses and teachers.

Arguments against:
• Fewer opportunities for direct interaction.
• Practical learning can be harder to organise.

Choose points from both sides, develop a balanced argument and give your own conclusion. You have 1 minute to prepare and 2 minutes to speak.$part3$,
      stimulus=null,
      metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
        'task_label','Part 3 — C1 balanced argument',
        'prep_seconds',60,
        'answer_seconds',120
      )
  where set_id=v_new and stage='speaking' and part_number=3;

  if (select count(*) from public.exam_questions where set_id=v_new)<>76
    or (select count(*) from public.exam_questions where set_id=v_new and stage='speaking' and prompt like 'PART %')<>3
    or exists(
      select 1 from public.exam_questions
      where set_id=v_new and stage='speaking'
        and (position(chr(10) in prompt)=0 or coalesce(stimulus,'')<>'')
    ) then
    raise exception 'CEFR_V51_CONTENT_VALIDATION_FAILED';
  end if;

  update public.exam_question_sets
  set status='published',published_at=now()
  where id=v_new;
end;
$cefr_v51$;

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
    v_required_version:=51;
  else
    v_expected:=array[40,40,2,3];
    v_parts:=array[4,3,2,3];
    v_duration:=1800;
    v_required_audio_parts:=4;
    v_required_version:=52;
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

revoke all on function public.start_full_exam(text) from public,anon;
grant execute on function public.start_full_exam(text) to authenticated;
