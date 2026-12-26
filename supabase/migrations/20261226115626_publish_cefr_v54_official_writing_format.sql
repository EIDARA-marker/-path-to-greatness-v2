CREATE OR REPLACE FUNCTION private.validate_exam_set_before_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_expected_total integer;
BEGIN
  IF NEW.status='published' AND OLD.status IS DISTINCT FROM 'published' THEN
    v_expected_total := CASE WHEN NEW.track='CEFR_MULTILEVEL' THEN 75 ELSE 85 END;

    IF (SELECT count(*) FROM public.exam_questions q WHERE q.set_id=NEW.id) <> v_expected_total THEN
      RAISE EXCEPTION 'INVALID_EXAM_QUESTION_TOTAL';
    END IF;

    IF NEW.track='CEFR_MULTILEVEL' THEN
      IF EXISTS (
        SELECT 1 FROM public.exam_questions q
        WHERE q.set_id=NEW.id AND q.stage='writing'
          AND (
            coalesce((q.metadata->>'min_words')::integer,0) <> CASE WHEN q.part_number=1 THEN 100 ELSE 200 END
            OR coalesce((q.metadata->>'max_words')::integer,0) <> CASE WHEN q.part_number=1 THEN 150 ELSE 250 END
          )
      ) THEN RAISE EXCEPTION 'INVALID_CEFR_WRITING_WORD_LIMITS'; END IF;
      IF EXISTS (
        SELECT 1
        FROM (VALUES
          ('listening',1,8),('listening',2,6),('listening',3,4),
          ('listening',4,5),('listening',5,6),('listening',6,6),
          ('reading',1,6),('reading',2,8),('reading',3,6),('reading',4,9),('reading',5,6),
          ('writing',1,1),('writing',2,1),
          ('speaking',1,1),('speaking',2,1),('speaking',3,1)
        ) AS e(stage,part_number,expected_count)
        LEFT JOIN (
          SELECT q.stage,q.part_number,count(*)::integer actual_count
          FROM public.exam_questions q WHERE q.set_id=NEW.id
          GROUP BY q.stage,q.part_number
        ) a USING(stage,part_number)
        WHERE coalesce(a.actual_count,0)<>e.expected_count
      ) THEN
        RAISE EXCEPTION 'INVALID_CEFR_PART_DISTRIBUTION';
      END IF;
    ELSE
      IF EXISTS (
        SELECT 1
        FROM (VALUES
          ('listening',1,10),('listening',2,10),('listening',3,10),('listening',4,10),
          ('reading',1,14),('reading',2,14),('reading',3,12),
          ('writing',1,1),('writing',2,1),
          ('speaking',1,1),('speaking',2,1),('speaking',3,1)
        ) AS e(stage,part_number,expected_count)
        LEFT JOIN (
          SELECT q.stage,q.part_number,count(*)::integer actual_count
          FROM public.exam_questions q WHERE q.set_id=NEW.id
          GROUP BY q.stage,q.part_number
        ) a USING(stage,part_number)
        WHERE coalesce(a.actual_count,0)<>e.expected_count
      ) THEN
        RAISE EXCEPTION 'INVALID_IELTS_PART_DISTRIBUTION';
      END IF;
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.exam_questions q
      LEFT JOIN public.exam_answer_keys k ON k.question_id=q.id
      WHERE q.set_id=NEW.id AND q.stage IN ('listening','reading')
        AND k.question_id IS NULL
    ) THEN
      RAISE EXCEPTION 'OBJECTIVE_ANSWER_KEY_MISSING';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.exam_questions q
      WHERE q.set_id=NEW.id AND q.stage='listening'
        AND coalesce(q.stimulus,'')=''
    ) THEN
      RAISE EXCEPTION 'LISTENING_SCRIPT_MISSING';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.exam_questions q
      WHERE q.set_id=NEW.id AND btrim(coalesce(q.prompt,''))=''
    ) THEN
      RAISE EXCEPTION 'QUESTION_PROMPT_MISSING';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.exam_questions q
      LEFT JOIN public.exam_answer_keys k ON k.question_id=q.id
      WHERE q.set_id=NEW.id
      GROUP BY q.stage,
        md5(concat_ws('|',
          lower(trim(coalesce(q.prompt,''))),
          lower(trim(coalesce(q.stimulus,''))),
          q.options::text,
          coalesce(k.answer::text,'')
        ))
      HAVING count(*)>1
    ) THEN
      RAISE EXCEPTION 'DUPLICATE_QUESTION_IN_PAPER';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.exam_questions q
      WHERE q.set_id=NEW.id
      GROUP BY q.stage,
        lower(regexp_replace(trim(q.prompt),'\\s+',' ','g'))
      HAVING count(*)>1
    ) THEN
      RAISE EXCEPTION 'DUPLICATE_PROMPT_IN_PAPER';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
;
do $migration$
declare
  v_source_id uuid;
  v_new_id uuid;
  v_count integer[];
  v_parts integer[];
begin
  select id into v_source_id
  from public.exam_question_sets
  where track='CEFR_MULTILEVEL' and version=53 and status='published'
  order by created_at desc limit 1;
  if v_source_id is null then raise exception 'CEFR_V53_SOURCE_NOT_FOUND'; end if;
  if exists(select 1 from public.exam_question_sets where track='CEFR_MULTILEVEL' and version=54) then
    raise exception 'CEFR_V54_ALREADY_EXISTS';
  end if;

  insert into public.exam_question_sets(track,ielts_module,level,version,title,status)
  select track,ielts_module,level,54,'CEFR Multilevel Full Exam — Official Format v54','draft'
  from public.exam_question_sets where id=v_source_id
  returning id into v_new_id;

  insert into public.exam_listening_scripts(set_id,part_number,part_title,part_instructions,audio_turns)
  select v_new_id,part_number,part_title,part_instructions,audio_turns
  from public.exam_listening_scripts where set_id=v_source_id;

  insert into public.exam_questions(set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select v_new_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
  from public.exam_questions where set_id=v_source_id;

  insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
  select q_new.id,k.answer,k.explanation,k.scoring_rubric
  from public.exam_questions q_old
  join public.exam_questions q_new
    on q_new.set_id=v_new_id and q_new.stage=q_old.stage
   and q_new.part_number=q_old.part_number and q_new.sequence_number=q_old.sequence_number
  join public.exam_answer_keys k on k.question_id=q_old.id
  where q_old.set_id=v_source_id;

  delete from public.exam_questions
  where set_id=v_new_id and stage='writing' and sequence_number=1;

  update public.exam_questions
  set sequence_number=1,part_number=1,
      prompt='You are a member of a local sports club. You have received this message: “The club will close its main hall for two weeks because repairs are needed. Some classes may move online, and members can suggest alternative arrangements.”'||E'\n'||'Write an email to the club manager. Explain how members are affected, suggest practical alternatives and ask for clear information about the temporary schedule. Write 100–150 words.',
      metadata=jsonb_build_object('min_words',100,'max_words',150,'task_label','Task 1 — Email')
  where set_id=v_new_id and stage='writing' and sequence_number=2;

  update public.exam_questions
  set sequence_number=2,part_number=2,
      prompt='Some people believe that learning a foreign language should be compulsory at school, while others think students should choose which subjects to study. Discuss both views and give your own opinion, supporting your ideas with examples. Write 200–250 words.',
      metadata=jsonb_build_object('min_words',200,'max_words',250,'task_label','Task 2 — Essay')
  where set_id=v_new_id and stage='writing' and sequence_number=3;

  select array[
    count(*) filter(where stage='listening')::integer,
    count(*) filter(where stage='reading')::integer,
    count(*) filter(where stage='writing')::integer,
    count(*) filter(where stage='speaking')::integer
  ] into v_count from public.exam_questions where set_id=v_new_id;

  select array[
    count(distinct part_number) filter(where stage='listening')::integer,
    count(distinct part_number) filter(where stage='reading')::integer,
    count(distinct part_number) filter(where stage='writing')::integer,
    count(distinct part_number) filter(where stage='speaking')::integer
  ] into v_parts from public.exam_questions where set_id=v_new_id;

  if v_count<>array[35,35,2,3] or v_parts<>array[6,5,2,3] then
    raise exception 'CEFR_V54_FORMAT_VALIDATION_FAILED: counts %, parts %',v_count,v_parts;
  end if;

  if exists(
    select 1 from public.exam_questions
    where set_id=v_new_id and stage='writing'
      and ((metadata->>'min_words')::integer not in (100,200)
        or (metadata->>'max_words')::integer not in (150,250))
  ) then raise exception 'CEFR_V54_WRITING_LIMITS_INVALID'; end if;

  if exists(
    select 1 from public.exam_questions q
    left join public.exam_answer_keys k on k.question_id=q.id
    where q.set_id=v_new_id and q.stage in ('listening','reading') and k.question_id is null
  ) then raise exception 'CEFR_V54_ANSWER_KEYS_MISSING'; end if;

  update public.exam_question_sets set status='published',published_at=now() where id=v_new_id;
end;
$migration$;