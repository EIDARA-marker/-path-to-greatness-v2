create or replace function private.validate_exam_set_before_publish()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_expected_total integer;
  v_expected_audio_parts integer;
begin
  if new.status='published' and old.status is distinct from 'published' then
    v_expected_total:=case when new.track='CEFR_MULTILEVEL' then 75 else 85 end;
    v_expected_audio_parts:=case when new.track='CEFR_MULTILEVEL' then 6 else 4 end;
    if (select count(*) from public.exam_questions q where q.set_id=new.id)<>v_expected_total then raise exception 'INVALID_EXAM_QUESTION_TOTAL'; end if;
    if new.track='CEFR_MULTILEVEL' then
      if exists(select 1 from public.exam_questions q where q.set_id=new.id and q.stage='writing' and (coalesce((q.metadata->>'min_words')::integer,0)<>case when q.part_number=1 then 100 else 200 end or coalesce((q.metadata->>'max_words')::integer,0)<>case when q.part_number=1 then 150 else 250 end)) then raise exception 'INVALID_CEFR_WRITING_WORD_LIMITS'; end if;
      if exists(select 1 from (values ('listening',1,8),('listening',2,6),('listening',3,4),('listening',4,5),('listening',5,6),('listening',6,6),('reading',1,6),('reading',2,8),('reading',3,6),('reading',4,9),('reading',5,6),('writing',1,1),('writing',2,1),('speaking',1,1),('speaking',2,1),('speaking',3,1)) as e(stage,part_number,expected_count) left join (select q.stage,q.part_number,count(*)::integer actual_count from public.exam_questions q where q.set_id=new.id group by q.stage,q.part_number) a using(stage,part_number) where coalesce(a.actual_count,0)<>e.expected_count) then raise exception 'INVALID_CEFR_PART_DISTRIBUTION'; end if;
    else
      if new.ielts_module='GENERAL_TRAINING' then
        if exists(select 1 from (values ('listening',1,10),('listening',2,10),('listening',3,10),('listening',4,10),('reading',1,13),('reading',2,13),('reading',3,14),('writing',1,1),('writing',2,1),('speaking',1,1),('speaking',2,1),('speaking',3,1)) as e(stage,part_number,expected_count) left join (select q.stage,q.part_number,count(*)::integer actual_count from public.exam_questions q where q.set_id=new.id group by q.stage,q.part_number) a using(stage,part_number) where coalesce(a.actual_count,0)<>e.expected_count) then raise exception 'INVALID_IELTS_GENERAL_PART_DISTRIBUTION'; end if;
      else
        if exists(select 1 from (values ('listening',1,10),('listening',2,10),('listening',3,10),('listening',4,10),('reading',1,14),('reading',2,14),('reading',3,12),('writing',1,1),('writing',2,1),('speaking',1,1),('speaking',2,1),('speaking',3,1)) as e(stage,part_number,expected_count) left join (select q.stage,q.part_number,count(*)::integer actual_count from public.exam_questions q where q.set_id=new.id group by q.stage,q.part_number) a using(stage,part_number) where coalesce(a.actual_count,0)<>e.expected_count) then raise exception 'INVALID_IELTS_ACADEMIC_PART_DISTRIBUTION'; end if;
      end if;
    end if;
    if (select count(*) from public.exam_listening_scripts a where a.set_id=new.id)<>v_expected_audio_parts then raise exception 'LISTENING_AUDIO_PARTS_MISSING'; end if;
    if exists(select 1 from public.exam_questions q left join public.exam_answer_keys k on k.question_id=q.id where q.set_id=new.id and q.stage in ('listening','reading') and k.question_id is null) then raise exception 'OBJECTIVE_ANSWER_KEY_MISSING'; end if;
    if exists(select 1 from public.exam_questions q where q.set_id=new.id and btrim(coalesce(q.prompt,''))='') then raise exception 'QUESTION_PROMPT_MISSING'; end if;
    if exists(select 1 from public.exam_questions q left join public.exam_answer_keys k on k.question_id=q.id where q.set_id=new.id group by q.stage,md5(concat_ws('|',lower(trim(coalesce(q.prompt,''))),lower(trim(coalesce(q.stimulus,''))),q.options::text,coalesce(k.answer::text,''))) having count(*)>1) then raise exception 'DUPLICATE_QUESTION_IN_PAPER'; end if;
    if exists(select 1 from public.exam_questions q where q.set_id=new.id group by q.stage,lower(regexp_replace(trim(q.prompt),'\\s+',' ','g')) having count(*)>1) then raise exception 'DUPLICATE_PROMPT_IN_PAPER'; end if;
  end if;
  return new;
end;
$function$;