do $migration$
declare
  r record;
  v_new_id uuid;
begin
  create temporary table _ielts_map_variant_question_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  for r in
    select id,track,ielts_module,level,version
    from public.exam_question_sets
    where id in (
      '42509df1-1a29-4b71-9ecf-21b551d28ce9'::uuid,
      'f1d435a4-8021-43a4-9403-f7ac7cdb5203'::uuid
    )
    order by ielts_module
  loop
    insert into public.exam_question_sets
      (track,ielts_module,level,version,title,status,published_at)
    values
      (r.track,r.ielts_module,r.level,r.version+1,
       case when r.ielts_module='ACADEMIC'
         then 'IELTS Academic Full Exam · v58 — map task visual corrected'
         else 'IELTS General Training Full Exam · v60 — map task visual corrected'
       end,
       'draft',null)
    returning id into v_new_id;

    truncate table _ielts_map_variant_question_map;
    insert into _ielts_map_variant_question_map(old_id,new_id)
    select q.id,gen_random_uuid()
    from public.exam_questions q where q.set_id=r.id;

    insert into public.exam_questions
      (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
    select
      m.new_id,
      v_new_id,
      q.stage,
      q.part_number,
      q.sequence_number,
      q.question_type,
      q.prompt,
      q.stimulus,
      q.options,
      q.points,
      case
        when q.stage='listening'
          and q.part_number=2
          and q.question_type='map_label'
          and q.metadata ? 'map_layout'
        then jsonb_set(
          coalesce(q.metadata,'{}'::jsonb),
          '{map_layout}',
          jsonb_build_array(
            jsonb_build_array('A','B','Lake'),
            jsonb_build_array('E','Central path','F'),
            jsonb_build_array('Main entrance','D','C')
          ),
          true
        )
        else q.metadata
      end
    from public.exam_questions q
    join _ielts_map_variant_question_map m on m.old_id=q.id;

    insert into public.exam_answer_keys
      (question_id,answer,explanation,scoring_rubric)
    select m.new_id,k.answer,k.explanation,k.scoring_rubric
    from public.exam_answer_keys k
    join _ielts_map_variant_question_map m on m.old_id=k.question_id;

    insert into public.exam_listening_scripts
      (set_id,part_number,part_title,part_instructions,audio_turns)
    select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
    from public.exam_listening_scripts a where a.set_id=r.id;

    if (select count(*) from public.exam_questions where set_id=v_new_id)<>85 then
      raise exception 'IELTS_MAP_FIX_TOTAL_INVALID';
    end if;
    if (select count(*) from public.exam_listening_scripts where set_id=v_new_id)<>4 then
      raise exception 'IELTS_MAP_FIX_AUDIO_PARTS_INVALID';
    end if;
    if (select count(*) from public.exam_questions q
        where q.set_id=v_new_id and q.stage='listening' and q.part_number=2
          and q.question_type='map_label' and q.metadata ? 'map_layout')<>1 then
      raise exception 'IELTS_MAP_FIX_QUESTION_COUNT_INVALID';
    end if;
    if exists(
      select 1
      from public.exam_questions q
      cross join lateral jsonb_array_elements(q.metadata->'map_layout') row_data
      cross join lateral jsonb_array_elements(row_data) cell
      where q.set_id=v_new_id and q.stage='listening' and q.part_number=2
        and q.question_type='map_label' and q.metadata ? 'map_layout'
        and cell#>>'{}' ilike any(array['%glasshouse%','%sculpture garden%','%toilets%','%café%','%picnic lawn%','%information point%'])
    ) then raise exception 'IELTS_MAP_FIX_LEAKS_ANSWERS'; end if;

    update public.exam_question_sets
    set status='published',published_at=now()
    where id=v_new_id;
  end loop;
end;
$migration$;