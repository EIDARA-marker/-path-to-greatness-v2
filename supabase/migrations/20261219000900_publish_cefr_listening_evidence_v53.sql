-- CEFR Multilevel v53: add audio-script evidence for every Listening
-- answer key, while preserving the corrected v52 Reading answers.

do $cefr_v53$
declare
  v_source uuid;
  v_new uuid;
begin
  select id into v_source from public.exam_question_sets
  where track='CEFR_MULTILEVEL' and version=52 and status='published' limit 1;
  if v_source is null then raise exception 'CEFR_V52_SOURCE_BANK_NOT_FOUND'; end if;
  if exists(select 1 from public.exam_question_sets where track='CEFR_MULTILEVEL' and version=53)
    then raise exception 'CEFR_V53_ALREADY_EXISTS'; end if;

  insert into public.exam_question_sets(track,ielts_module,level,version,title,status,published_at)
  select track,ielts_module,level,53,
    'CEFR Multilevel Full Exam · v53 — Listening evidence verified',
    'draft',null
  from public.exam_question_sets where id=v_source
  returning id into v_new;

  insert into public.exam_listening_scripts(set_id,part_number,part_title,part_instructions,audio_turns)
  select v_new,part_number,part_title,part_instructions,audio_turns
  from public.exam_listening_scripts where set_id=v_source;

  insert into public.exam_questions(set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select v_new,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
  from public.exam_questions where set_id=v_source;

  insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
  select new_q.id,old_key.answer,old_key.explanation,old_key.scoring_rubric
  from public.exam_questions new_q
  join public.exam_questions old_q
    on old_q.set_id=v_source and old_q.stage=new_q.stage
   and old_q.sequence_number=new_q.sequence_number
  join public.exam_answer_keys old_key on old_key.question_id=old_q.id
  where new_q.set_id=v_new;

  update public.exam_answer_keys k
  set scoring_rubric=coalesce(k.scoring_rubric,'{}'::jsonb)
      || jsonb_build_object('evidence',e.evidence)
  from public.exam_questions q
  join (values
    (1,1,'I will arrive fifteen minutes late.'),
(1,2,'It''s opposite the post office, next to the bank.'),
(1,3,'Check your student email. They sent a digital copy.'),
(1,4,'Neither, thanks. Just a glass of water.'),
(1,5,'It was cheaper, and it gets me there before lunch.'),
(1,6,'I only need to add the final chart.'),
(1,7,'It is closed for repairs.'),
(1,8,'especially the lesson on outdoor lighting.'),
(2,9,'The first session will take place on Saturday 11 October.'),
(2,10,'Registration begins at 9:15 in the main reception area.'),
(2,11,'The morning workshop will be held in Room 204'),
(2,12,'There will be a short break at 11:00.'),
(2,13,'The afternoon session begins at 12:30'),
(2,14,'use the public car park behind the building.'),
(3,15,'I chose the photography club because it gives me a chance to be creative.'),
(3,16,'I used to travel everywhere by bus, which took a long time and cost quite a lot each month.'),
(3,17,'I joined the cooking sessions because I wanted to become more independent.'),
(3,18,'I signed up for the local history walks because I have lived in this town for years but know very little about its past.'),
(4,19,'The quiet reading area is on the top floor.'),
(4,20,'The digital learning room is on the lower floor. It contains computers and recording equipment'),
(4,21,'there is a small exhibition about the town''s history.'),
(4,22,'Families will find the children''s storytelling room beside the main lift. Volunteers will organise activities there on Saturday mornings.'),
(4,23,'a garden has been created for people who prefer to study outdoors. It includes tables, benches and shaded areas, but it will not open until early spring'),
(5,24,'the laboratory equipment we need is unavailable this month.'),
(5,25,'Next Thursday afternoon.'),
(5,26,'If you are a beginner, try the blue guide on the second shelf.'),
(5,27,'they must be returned within two weeks.'),
(5,28,'The main improvement is in the second paragraph. At the moment, you make a strong point but move to the next idea too quickly. Add one more example and explain how it supports your opinion.'),
(5,29,'Your deadline is Monday morning'),
(6,30,'Trees and plants provide shade'),
(6,31,'Leaves also collect some dust from the air'),
(6,32,'food and shelter for insects and birds'),
(6,33,'residents who lived within a short walk of a park reported spending more time outdoors.'),
(6,34,'safe paths and good lighting were important'),
(6,35,'planners should provide benches, drinking water and accessible paths.')
  ) as e(part_number,sequence_number,evidence)
    on e.part_number=q.part_number and e.sequence_number=q.sequence_number
  where q.set_id=v_new and q.stage='listening' and k.question_id=q.id;

  if (select count(*) from public.exam_questions where set_id=v_new)<>76
    or (select count(*) from public.exam_answer_keys k join public.exam_questions q on q.id=k.question_id
        where q.set_id=v_new and q.stage='listening'
          and coalesce(k.scoring_rubric->>'evidence','')<>'')<>35
    or exists(
      select 1 from public.exam_questions q
      join public.exam_answer_keys k on k.question_id=q.id
      join public.exam_listening_scripts a on a.set_id=q.set_id and a.part_number=q.part_number
      cross join lateral (
        select string_agg(turn.value->>'text',' ') as transcript
        from jsonb_array_elements(a.audio_turns) turn(value)
      ) t
      where q.set_id=v_new and q.stage='listening'
        and position(lower(k.scoring_rubric->>'evidence') in lower(t.transcript))=0
    )
    or exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=v_new and q.stage in ('listening','reading') and k.question_id is null
    ) then
    raise exception 'CEFR_V53_LISTENING_VALIDATION_FAILED';
  end if;

  update public.exam_question_sets set status='published',published_at=now() where id=v_new;
end;
$cefr_v53$;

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

revoke all on function public.start_full_exam(text) from public,anon;
grant execute on function public.start_full_exam(text) to authenticated;
