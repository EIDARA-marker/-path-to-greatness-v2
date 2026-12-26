do $migration$
declare
  r record;
  v_new_id uuid;
begin
  create temporary table _tts_speaker_variant_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  for r in
    select id,track,ielts_module,level,version
    from public.exam_question_sets
    where id in (
      'dfa4b1b1-e54f-48c3-8aea-aef9cd1b178c'::uuid,
      'e46919ff-6ee5-4491-9471-339c60a4583f'::uuid,
      'b90b6d85-3759-4d56-aab2-c8f92af54213'::uuid
    )
    order by track,ielts_module
  loop
    insert into public.exam_question_sets
      (track,ielts_module,level,version,title,status,published_at)
    values
      (r.track,r.ielts_module,r.level,r.version+1,
       case
         when r.track='CEFR_MULTILEVEL' then 'CEFR Multilevel Full Exam — Current Official Format v58'
         when r.ielts_module='ACADEMIC' then 'IELTS Academic Full Exam · v57 — distinct Listening speakers'
         else 'IELTS General Training Full Exam · v59 — distinct Listening speakers'
       end,
       'draft',null)
    returning id into v_new_id;

    truncate table _tts_speaker_variant_map;
    insert into _tts_speaker_variant_map(old_id,new_id)
    select q.id,gen_random_uuid()
    from public.exam_questions q where q.set_id=r.id;

    insert into public.exam_questions
      (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
    select m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
           q.prompt,q.stimulus,q.options,q.points,q.metadata
    from public.exam_questions q
    join _tts_speaker_variant_map m on m.old_id=q.id;

    insert into public.exam_answer_keys
      (question_id,answer,explanation,scoring_rubric)
    select m.new_id,k.answer,k.explanation,k.scoring_rubric
    from public.exam_answer_keys k
    join _tts_speaker_variant_map m on m.old_id=k.question_id;

    insert into public.exam_listening_scripts
      (set_id,part_number,part_title,part_instructions,audio_turns)
    select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
    from public.exam_listening_scripts a where a.set_id=r.id;

    if r.track='CEFR_MULTILEVEL' then
      update public.exam_listening_scripts s
      set audio_turns=(
        select jsonb_agg(
          jsonb_set(
            t.turn,'{speaker}',
            to_jsonb(case t.turn->>'speaker'
              when 'Student' then 'SpeakerA'
              when 'Friend' then 'SpeakerB'
              when 'Customer' then 'SpeakerA'
              when 'Librarian' then 'SpeakerB'
              when 'Tutor' then 'SpeakerB'
              else t.turn->>'speaker'
            end)
          )
          order by t.ordinality
        )
        from jsonb_array_elements(s.audio_turns) with ordinality as t(turn,ordinality)
      )
      where s.set_id=v_new_id and s.part_number=5;
    else
      update public.exam_listening_scripts s
      set audio_turns=(
        select jsonb_agg(
          jsonb_set(
            t.turn,'{speaker}',
            to_jsonb(case t.turn->>'speaker'
              when 'Maya' then 'Student'
              when 'Leo' then 'Student'
              else t.turn->>'speaker'
            end)
          )
          order by t.ordinality
        )
        from jsonb_array_elements(s.audio_turns) with ordinality as t(turn,ordinality)
      )
      where s.set_id=v_new_id and s.part_number=3;
    end if;

    if exists(
      select 1 from public.exam_listening_scripts a
      where a.set_id=v_new_id and a.part_number<>3
        and (select count(distinct t->>'speaker') from jsonb_array_elements(a.audio_turns) t)>2
        and r.track='IELTS'
    ) then raise exception 'IELTS_AUDIO_SPEAKER_COUNT_INVALID'; end if;

    if r.track='CEFR_MULTILEVEL' and (
      (select count(distinct t->>'speaker') from public.exam_listening_scripts a cross join lateral jsonb_array_elements(a.audio_turns) t where a.set_id=v_new_id and a.part_number=3)<>4
      or (select count(distinct t->>'speaker') from public.exam_listening_scripts a cross join lateral jsonb_array_elements(a.audio_turns) t where a.set_id=v_new_id and a.part_number=5)<>2
    ) then raise exception 'CEFR_AUDIO_SPEAKER_NORMALIZATION_FAILED'; end if;

    if r.track='IELTS' and (
      (select count(distinct t->>'speaker') from public.exam_listening_scripts a cross join lateral jsonb_array_elements(a.audio_turns) t where a.set_id=v_new_id and a.part_number=3)<>2
    ) then raise exception 'IELTS_PART3_SPEAKER_NORMALIZATION_FAILED'; end if;

    update public.exam_question_sets
    set status='published',published_at=now()
    where id=v_new_id;
  end loop;
end;
$migration$;