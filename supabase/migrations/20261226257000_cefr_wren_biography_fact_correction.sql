do $migration$
declare
  r record;
  v_new_id uuid;
  v_old text := 'Wren''s early education remains somewhat uncertain, as there are no records confirming whether he attended any formal school. However, historical sources show that in 1650 he entered Oxford University, where he studied mathematics and natural philosophy — what we now call science.';
  v_new text := 'Details of Wren''s early schooling are not fully documented. He was taught at home by a private tutor and his father before entering Oxford in 1650, where he studied mathematics and natural philosophy — what we now call science.';
begin
  select id,track,ielts_module,level,version
  into r
  from public.exam_question_sets
  where id='b3c1d5e1-62de-46c4-91c0-bfc2f1b2f00b'::uuid
  for share;
  if not found then raise exception 'CEFR_ACTIVE_SOURCE_SET_NOT_FOUND'; end if;

  insert into public.exam_question_sets
    (track,ielts_module,level,version,title,status,published_at)
  values
    (r.track,r.ielts_module,r.level,r.version+1,
     'CEFR Multilevel Full Exam — v63 Wren biography fact correction',
     'draft',null)
  returning id into v_new_id;

  create temporary table _cefr_wren_fact_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  insert into _cefr_wren_fact_map(old_id,new_id)
  select q.id,gen_random_uuid()
  from public.exam_questions q where q.set_id=r.id;

  insert into public.exam_questions
    (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select
    m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
    q.prompt,
    case when q.stage='reading' and q.part_number=4
      then replace(q.stimulus,v_old,v_new)
      else q.stimulus
    end,
    q.options,q.points,q.metadata
  from public.exam_questions q
  join _cefr_wren_fact_map m on m.old_id=q.id;

  insert into public.exam_answer_keys
    (question_id,answer,explanation,scoring_rubric)
  select m.new_id,k.answer,k.explanation,k.scoring_rubric
  from public.exam_answer_keys k
  join _cefr_wren_fact_map m on m.old_id=k.question_id;

  insert into public.exam_listening_scripts
    (set_id,part_number,part_title,part_instructions,audio_turns)
  select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
  from public.exam_listening_scripts a where a.set_id=r.id;

  if (select count(*) from public.exam_questions where set_id=v_new_id)<>76 then
    raise exception 'CEFR_WREN_FIX_TOTAL_INVALID';
  end if;
  if (select count(*) from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=4 and stimulus ilike '%Details of Wren''s early schooling are not fully documented%')<>9 then
    raise exception 'CEFR_WREN_FIX_PASSAGE_INVALID';
  end if;
  if exists(select 1 from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=4 and stimulus ilike '%no records confirming whether he attended any formal school%') then
    raise exception 'CEFR_WREN_FIX_OLD_CLAIM_REMAINS';
  end if;

  update public.exam_question_sets
  set status='published',published_at=now()
  where id=v_new_id;
end;
$migration$;