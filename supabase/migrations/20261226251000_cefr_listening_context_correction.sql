do $migration$
declare
  r record;
  v_new_id uuid;
begin
  select id,track,ielts_module,level,version
  into r
  from public.exam_question_sets
  where id='5e44f4ad-fe1d-4925-bb71-877a6f6b6072'::uuid
  for share;
  if not found then raise exception 'CEFR_ACTIVE_SOURCE_SET_NOT_FOUND'; end if;

  insert into public.exam_question_sets
    (track,ielts_module,level,version,title,status,published_at)
  values
    (r.track,r.ielts_module,r.level,r.version+1,
     'CEFR Multilevel Full Exam — v59 listening context correction',
     'draft',null)
  returning id into v_new_id;

  create temporary table _cefr_context_variant_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  insert into _cefr_context_variant_map(old_id,new_id)
  select q.id,gen_random_uuid()
  from public.exam_questions q where q.set_id=r.id;

  insert into public.exam_questions
    (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
         q.prompt,q.stimulus,q.options,q.points,q.metadata
  from public.exam_questions q
  join _cefr_context_variant_map m on m.old_id=q.id;

  insert into public.exam_answer_keys
    (question_id,answer,explanation,scoring_rubric)
  select m.new_id,k.answer,k.explanation,k.scoring_rubric
  from public.exam_answer_keys k
  join _cefr_context_variant_map m on m.old_id=k.question_id;

  insert into public.exam_listening_scripts
    (set_id,part_number,part_title,part_instructions,audio_turns)
  select
    v_new_id,
    a.part_number,
    a.part_title,
    a.part_instructions,
    case when a.part_number=1
      then jsonb_set(a.audio_turns,'{0,text}',to_jsonb('Are you still coming to the study group at six tonight?'::text))
      else a.audio_turns
    end
  from public.exam_listening_scripts a
  where a.set_id=r.id;

  if (select count(*) from public.exam_questions where set_id=v_new_id)<>76 then
    raise exception 'CEFR_CONTEXT_FIX_TOTAL_INVALID';
  end if;
  if (select count(*) from public.exam_listening_scripts where set_id=v_new_id)<>6 then
    raise exception 'CEFR_CONTEXT_FIX_AUDIO_PARTS_INVALID';
  end if;
  if (select audio_turns->0->>'text' from public.exam_listening_scripts where set_id=v_new_id and part_number=1)
     <>'Are you still coming to the study group at six tonight?' then
    raise exception 'CEFR_CONTEXT_FIX_SCRIPT_INVALID';
  end if;

  update public.exam_question_sets
  set status='published',published_at=now()
  where id=v_new_id;
end;
$migration$;