do $migration$
declare
  r record;
  v_new_id uuid;
begin
  select id,track,ielts_module,level,version
  into r
  from public.exam_question_sets
  where id='bbcac408-0cb8-46ac-acab-db2bf0fb4f65'::uuid
  for share;
  if not found then raise exception 'IELTS_ACADEMIC_ACTIVE_SET_NOT_FOUND'; end if;

  insert into public.exam_question_sets
    (track,ielts_module,level,version,title,status,published_at)
  values
    (r.track,r.ielts_module,r.level,r.version+1,
     'IELTS Academic Full Exam · v59 — reading answer precision',
     'draft',null)
  returning id into v_new_id;

  create temporary table _academic_reading_variant_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  insert into _academic_reading_variant_map(old_id,new_id)
  select q.id,gen_random_uuid()
  from public.exam_questions q where q.set_id=r.id;

  insert into public.exam_questions
    (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select
    m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
    case
      when q.stage='reading' and q.part_number=3 and q.sequence_number=29
      then 'The passage says dunes can be damaged when visitors create informal paths across them.'
      else q.prompt
    end,
    case
      when q.stage='reading' and q.part_number=2
      then replace(q.stimulus,'feedback from colleagues','colleague feedback')
      else q.stimulus
    end,
    q.options,q.points,q.metadata
  from public.exam_questions q
  join _academic_reading_variant_map m on m.old_id=q.id;

  insert into public.exam_answer_keys
    (question_id,answer,explanation,scoring_rubric)
  select m.new_id,k.answer,k.explanation,k.scoring_rubric
  from public.exam_answer_keys k
  join _academic_reading_variant_map m on m.old_id=k.question_id;

  insert into public.exam_listening_scripts
    (set_id,part_number,part_title,part_instructions,audio_turns)
  select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
  from public.exam_listening_scripts a where a.set_id=r.id;

  if (select count(*) from public.exam_questions where set_id=v_new_id)<>85 then
    raise exception 'ACADEMIC_READING_FIX_TOTAL_INVALID';
  end if;
  if (select count(*) from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=2 and stimulus ilike '%colleague feedback%')<>14 then
    raise exception 'ACADEMIC_READING_FIX_PASSAGE_NOT_UPDATED';
  end if;
  if (select prompt from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=3 and sequence_number=29)
     <>'The passage says dunes can be damaged when visitors create informal paths across them.' then
    raise exception 'ACADEMIC_READING_FIX_PROMPT_INVALID';
  end if;
  if (select answer from public.exam_answer_keys k join public.exam_questions q on q.id=k.question_id
      where q.set_id=v_new_id and q.stage='reading' and q.part_number=3 and q.sequence_number=29)<>'"TRUE"'::jsonb then
    raise exception 'ACADEMIC_READING_FIX_KEY_INVALID';
  end if;
  if (select count(*) from public.exam_listening_scripts where set_id=v_new_id)<>4 then
    raise exception 'ACADEMIC_READING_FIX_AUDIO_INVALID';
  end if;

  update public.exam_question_sets
  set status='published',published_at=now()
  where id=v_new_id;
end;
$migration$;