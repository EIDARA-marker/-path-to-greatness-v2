-- CEFR Multilevel v56 corrects the Part 2 date answer limit.
with new_set as (
  insert into public.exam_question_sets(track,ielts_module,level,version,title,status)
  select 'CEFR_MULTILEVEL',null,'MULTILEVEL',56,'CEFR Multilevel Full Exam — Official Format v56','draft'
  where not exists (
    select 1 from public.exam_question_sets
    where track='CEFR_MULTILEVEL' and ielts_module is null and level='MULTILEVEL' and version=56
  )
  returning id
),
target as (
  select id from new_set
  union all
  select id from public.exam_question_sets
  where track='CEFR_MULTILEVEL' and ielts_module is null and level='MULTILEVEL' and version=56
  limit 1
),
source_set as (
  select id from public.exam_question_sets
  where track='CEFR_MULTILEVEL' and ielts_module is null and version=55 and status='published'
  limit 1
),
copied_questions as (
  insert into public.exam_questions(set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select target.id,q.stage,q.part_number,q.sequence_number,q.question_type,q.prompt,q.stimulus,q.options,q.points,
    case
      when q.stage='listening' and q.part_number=2 and q.question_type='note_completion'
      then coalesce(q.metadata,'{}'::jsonb)
        || jsonb_build_object('word_limit','NO MORE THAN TWO WORDS AND/OR A NUMBER')
        || case when q.sequence_number=9
          then jsonb_build_object('part_instructions','Listen to the monologue and complete the notes. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.')
          else '{}'::jsonb end
      else coalesce(q.metadata,'{}'::jsonb)
    end
  from target cross join source_set join public.exam_questions q on q.set_id=source_set.id
  returning id,stage,part_number,sequence_number
),
copied_keys as (
  insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
  select c.id,k.answer,k.explanation,k.scoring_rubric
  from copied_questions c cross join source_set
  join public.exam_questions oldq on oldq.set_id=source_set.id and oldq.stage=c.stage
    and oldq.part_number=c.part_number and oldq.sequence_number=c.sequence_number
  join public.exam_answer_keys k on k.question_id=oldq.id
  returning question_id
),
copied_audio as (
  insert into public.exam_listening_scripts(set_id,part_number,part_title,part_instructions,audio_turns)
  select target.id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
  from target cross join source_set join public.exam_listening_scripts a on a.set_id=source_set.id
  returning id
)
select (select id from target) as set_id,
       (select count(*) from copied_questions) as questions,
       (select count(*) from copied_keys) as answer_keys,
       (select count(*) from copied_audio) as audio_parts;

update public.exam_question_sets
set status='published',published_at=coalesce(published_at,now())
where track='CEFR_MULTILEVEL' and ielts_module is null and level='MULTILEVEL' and version=56 and status='draft';
