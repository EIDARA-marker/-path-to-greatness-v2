do $migration$
declare
  r record;
  v_new_id uuid;
  v_old_closing text := 'Readers may also benefit from checking dates, contact details and local rules before making arrangements. Such information can change, so a short final review helps prevent misunderstandings and makes planning more reliable for everyone involved.';
  v_new_closing text := 'Before expanding the service, the trust will review repair records, volunteer training and partner feedback. This should help organisers decide which neighbourhoods need sessions and what support is necessary to keep the project safe and useful.';
begin
  create temporary table _gt_reading_variant_question_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  select id,track,ielts_module,level,version
  into r
  from public.exam_question_sets
  where id='3191d29d-61da-4cf0-ab4a-d61f0f5e44a0'::uuid
  for share;

  if not found then raise exception 'GT_ACTIVE_SOURCE_SET_NOT_FOUND'; end if;

  insert into public.exam_question_sets
    (track,ielts_module,level,version,title,status,published_at)
  values
    (r.track,r.ielts_module,r.level,r.version+1,
     'IELTS General Training Full Exam · v61 — reading passage editorial correction',
     'draft',null)
  returning id into v_new_id;

  insert into _gt_reading_variant_question_map(old_id,new_id)
  select q.id,gen_random_uuid()
  from public.exam_questions q where q.set_id=r.id;

  insert into public.exam_questions
    (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select
    m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
    q.prompt,
    case
      when q.stage='reading' and q.part_number=3
        then replace(q.stimulus,v_old_closing,v_new_closing)
      else q.stimulus
    end,
    q.options,q.points,q.metadata
  from public.exam_questions q
  join _gt_reading_variant_question_map m on m.old_id=q.id;

  insert into public.exam_answer_keys
    (question_id,answer,explanation,scoring_rubric)
  select m.new_id,k.answer,k.explanation,k.scoring_rubric
  from public.exam_answer_keys k
  join _gt_reading_variant_question_map m on m.old_id=k.question_id;

  insert into public.exam_listening_scripts
    (set_id,part_number,part_title,part_instructions,audio_turns)
  select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
  from public.exam_listening_scripts a where a.set_id=r.id;

  if (select count(*) from public.exam_questions where set_id=v_new_id)<>85 then
    raise exception 'GT_EDITORIAL_FIX_TOTAL_INVALID';
  end if;
  if (select count(*) from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=3 and stimulus like '%'||v_new_closing||'%')<>14 then
    raise exception 'GT_EDITORIAL_FIX_PASSAGE_NOT_UPDATED';
  end if;
  if exists(select 1 from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=3 and stimulus ilike '%Readers may also benefit%') then
    raise exception 'GT_EDITORIAL_FIX_OLD_FILLER_REMAINS';
  end if;
  if (select count(*) from public.exam_listening_scripts where set_id=v_new_id)<>4 then
    raise exception 'GT_EDITORIAL_FIX_AUDIO_PARTS_INVALID';
  end if;

  update public.exam_question_sets
  set status='published',published_at=now()
  where id=v_new_id;
end;
$migration$;