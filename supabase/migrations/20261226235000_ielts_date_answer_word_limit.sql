do $migration$
declare
  r record;
  v_new_id uuid;
  v_new_version integer;
begin
  create temporary table _ielts_date_fix_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  for r in
    select id,track,ielts_module,level,version,title
    from public.exam_question_sets
    where id in (
      '0ce3ce0b-928a-4b3f-b847-791e2f37a791'::uuid,
      '63e910c0-8d96-451d-b49a-22b72ce944aa'::uuid
    )
    order by ielts_module
  loop
    v_new_version:=r.version+1;
    insert into public.exam_question_sets
      (track,ielts_module,level,version,title,status,published_at)
    values
      (r.track,r.ielts_module,r.level,v_new_version,
       case when r.ielts_module='ACADEMIC'
         then 'IELTS Academic Full Exam · v55 — Listening answer-limit correction'
         else 'IELTS General Training Full Exam · v57 — Listening answer-limit correction'
       end,
       'draft',null)
    returning id into v_new_id;

    truncate table _ielts_date_fix_map;
    insert into _ielts_date_fix_map(old_id,new_id)
    select q.id,gen_random_uuid()
    from public.exam_questions q where q.set_id=r.id;

    insert into public.exam_questions
      (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
    select m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
           q.prompt,q.stimulus,q.options,q.points,q.metadata
    from public.exam_questions q
    join _ielts_date_fix_map m on m.old_id=q.id;

    insert into public.exam_answer_keys
      (question_id,answer,explanation,scoring_rubric)
    select m.new_id,k.answer,k.explanation,k.scoring_rubric
    from public.exam_answer_keys k
    join _ielts_date_fix_map m on m.old_id=k.question_id;

    insert into public.exam_listening_scripts
      (set_id,part_number,part_title,part_instructions,audio_turns)
    select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
    from public.exam_listening_scripts a where a.set_id=r.id;

    update public.exam_answer_keys ak
    set answer='["18 March","18th March","March 18","March 18th"]'::jsonb
    from public.exam_questions q
    where q.id=ak.question_id and q.set_id=v_new_id
      and q.stage='listening' and q.part_number=1 and q.sequence_number=4;

    if (select count(*) from public.exam_questions where set_id=v_new_id)<>85 then
      raise exception 'IELTS_DATE_FIX_TOTAL_INVALID';
    end if;
    if (select count(*) from public.exam_listening_scripts where set_id=v_new_id)<>4 then
      raise exception 'IELTS_DATE_FIX_AUDIO_PARTS_INVALID';
    end if;
    if (select answer from public.exam_answer_keys k
        join public.exam_questions q on q.id=k.question_id
        where q.set_id=v_new_id and q.stage='listening' and q.sequence_number=4)
        <> '["18 March","18th March","March 18","March 18th"]'::jsonb then
      raise exception 'IELTS_DATE_FIX_ANSWER_LIMIT_INVALID';
    end if;

    update public.exam_question_sets
    set status='published',published_at=now()
    where id=v_new_id;
  end loop;
end;
$migration$;