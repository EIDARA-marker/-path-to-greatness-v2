do $migration$
declare
  r record;
  v_new_id uuid;
begin
  select id,track,ielts_module,level,version
  into r
  from public.exam_question_sets
  where id='0f15ba8d-cbd6-4706-a7c1-252ccced0fa0'::uuid
  for share;
  if not found then raise exception 'CEFR_ACTIVE_SOURCE_SET_NOT_FOUND'; end if;

  insert into public.exam_question_sets
    (track,ielts_module,level,version,title,status,published_at)
  values
    (r.track,r.ielts_module,r.level,r.version+1,
     'CEFR Multilevel Full Exam — v60 listening answer-option precision',
     'draft',null)
  returning id into v_new_id;

  create temporary table _cefr_option_variant_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  insert into _cefr_option_variant_map(old_id,new_id)
  select q.id,gen_random_uuid()
  from public.exam_questions q where q.set_id=r.id;

  insert into public.exam_questions
    (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select
    m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
    q.prompt,q.stimulus,
    case when q.stage='listening' and q.part_number=5 and q.sequence_number=28
      then jsonb_set(q.options,'{2,label}',to_jsonb('Develop the second paragraph with another example'::text),true)
      else q.options
    end,
    q.points,q.metadata
  from public.exam_questions q
  join _cefr_option_variant_map m on m.old_id=q.id;

  insert into public.exam_answer_keys
    (question_id,answer,explanation,scoring_rubric)
  select m.new_id,k.answer,k.explanation,k.scoring_rubric
  from public.exam_answer_keys k
  join _cefr_option_variant_map m on m.old_id=k.question_id;

  insert into public.exam_listening_scripts
    (set_id,part_number,part_title,part_instructions,audio_turns)
  select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
  from public.exam_listening_scripts a where a.set_id=r.id;

  if (select count(*) from public.exam_questions where set_id=v_new_id)<>76 then
    raise exception 'CEFR_OPTION_FIX_TOTAL_INVALID';
  end if;
  if (select options->2->>'label' from public.exam_questions where set_id=v_new_id and stage='listening' and part_number=5 and sequence_number=28)
     <>'Develop the second paragraph with another example' then
    raise exception 'CEFR_OPTION_FIX_TEXT_INVALID';
  end if;
  if (select answer from public.exam_answer_keys k join public.exam_questions q on q.id=k.question_id
      where q.set_id=v_new_id and q.stage='listening' and q.part_number=5 and q.sequence_number=28)<>'"C"'::jsonb then
    raise exception 'CEFR_OPTION_FIX_ANSWER_KEY_CHANGED';
  end if;

  update public.exam_question_sets
  set status='published',published_at=now()
  where id=v_new_id;
end;
$migration$;