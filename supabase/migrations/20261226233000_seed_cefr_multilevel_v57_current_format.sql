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
    v_expected_total:=case
      when new.track='CEFR_MULTILEVEL' and new.version>=57 then 76
      when new.track='CEFR_MULTILEVEL' then 75
      else 85
    end;
    v_expected_audio_parts:=case when new.track='CEFR_MULTILEVEL' then 6 else 4 end;
    if (select count(*) from public.exam_questions q where q.set_id=new.id)<>v_expected_total then
      raise exception 'INVALID_EXAM_QUESTION_TOTAL';
    end if;
    if new.track='CEFR_MULTILEVEL' then
      if new.version>=57 then
        if exists(
          select 1 from public.exam_questions q
          where q.set_id=new.id and q.stage='writing'
            and (
              coalesce((q.metadata->>'min_words')::integer,0)<>case q.part_number when 1 then 40 when 2 then 120 when 3 then 180 else -1 end
              or coalesce((q.metadata->>'max_words')::integer,0)<>case q.part_number when 1 then 65 when 2 then 150 when 3 then 200 else -1 end
            )
        ) then raise exception 'INVALID_CEFR_WRITING_WORD_LIMITS'; end if;
        if exists(
          select 1 from (
            values
              ('listening',1,8),('listening',2,6),('listening',3,4),('listening',4,5),('listening',5,6),('listening',6,6),
              ('reading',1,6),('reading',2,8),('reading',3,6),('reading',4,9),('reading',5,6),
              ('writing',1,1),('writing',2,1),('writing',3,1),
              ('speaking',1,1),('speaking',2,1),('speaking',3,1)
          ) as e(stage,part_number,expected_count)
          left join (
            select q.stage,q.part_number,count(*)::integer actual_count
            from public.exam_questions q where q.set_id=new.id group by q.stage,q.part_number
          ) a using(stage,part_number)
          where coalesce(a.actual_count,0)<>e.expected_count
        ) then raise exception 'INVALID_CEFR_PART_DISTRIBUTION'; end if;
        if exists(
          select 1 from public.exam_questions q
          where q.set_id=new.id and q.stage='listening'
            and q.part_number in (3,4) and q.question_type<>'matching'
        ) then raise exception 'INVALID_CEFR_LISTENING_MATCHING_TYPES'; end if;
      else
        if exists(
          select 1 from public.exam_questions q
          where q.set_id=new.id and q.stage='writing'
            and (
              coalesce((q.metadata->>'min_words')::integer,0)<>case when q.part_number=1 then 100 else 200 end
              or coalesce((q.metadata->>'max_words')::integer,0)<>case when q.part_number=1 then 150 else 250 end
            )
        ) then raise exception 'INVALID_CEFR_WRITING_WORD_LIMITS'; end if;
        if exists(
          select 1 from (
            values
              ('listening',1,8),('listening',2,6),('listening',3,4),('listening',4,5),('listening',5,6),('listening',6,6),
              ('reading',1,6),('reading',2,8),('reading',3,6),('reading',4,9),('reading',5,6),
              ('writing',1,1),('writing',2,1),
              ('speaking',1,1),('speaking',2,1),('speaking',3,1)
          ) as e(stage,part_number,expected_count)
          left join (
            select q.stage,q.part_number,count(*)::integer actual_count
            from public.exam_questions q where q.set_id=new.id group by q.stage,q.part_number
          ) a using(stage,part_number)
          where coalesce(a.actual_count,0)<>e.expected_count
        ) then raise exception 'INVALID_CEFR_PART_DISTRIBUTION'; end if;
      end if;
    else
      if new.ielts_module='GENERAL_TRAINING' then
        if exists(
          select 1 from (
            values
              ('listening',1,10),('listening',2,10),('listening',3,10),('listening',4,10),
              ('reading',1,13),('reading',2,13),('reading',3,14),
              ('writing',1,1),('writing',2,1),('speaking',1,1),('speaking',2,1),('speaking',3,1)
          ) as e(stage,part_number,expected_count)
          left join (
            select q.stage,q.part_number,count(*)::integer actual_count
            from public.exam_questions q where q.set_id=new.id group by q.stage,q.part_number
          ) a using(stage,part_number)
          where coalesce(a.actual_count,0)<>e.expected_count
        ) then raise exception 'INVALID_IELTS_GENERAL_PART_DISTRIBUTION'; end if;
      else
        if exists(
          select 1 from (
            values
              ('listening',1,10),('listening',2,10),('listening',3,10),('listening',4,10),
              ('reading',1,14),('reading',2,14),('reading',3,12),
              ('writing',1,1),('writing',2,1),('speaking',1,1),('speaking',2,1),('speaking',3,1)
          ) as e(stage,part_number,expected_count)
          left join (
            select q.stage,q.part_number,count(*)::integer actual_count
            from public.exam_questions q where q.set_id=new.id group by q.stage,q.part_number
          ) a using(stage,part_number)
          where coalesce(a.actual_count,0)<>e.expected_count
        ) then raise exception 'INVALID_IELTS_ACADEMIC_PART_DISTRIBUTION'; end if;
      end if;
    end if;
    if (select count(*) from public.exam_listening_scripts a where a.set_id=new.id)<>v_expected_audio_parts then
      raise exception 'LISTENING_AUDIO_PARTS_MISSING';
    end if;
    if exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=new.id and q.stage in ('listening','reading') and k.question_id is null
    ) then raise exception 'OBJECTIVE_ANSWER_KEY_MISSING'; end if;
    if exists(
      select 1 from public.exam_questions q where q.set_id=new.id and btrim(coalesce(q.prompt,''))=''
    ) then raise exception 'QUESTION_PROMPT_MISSING'; end if;
    if exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=new.id
      group by q.stage,md5(concat_ws('|',lower(trim(coalesce(q.prompt,''))),lower(trim(coalesce(q.stimulus,''))),q.options::text,coalesce(k.answer::text,'')))
      having count(*)>1
    ) then raise exception 'DUPLICATE_QUESTION_IN_PAPER'; end if;
    if exists(
      select 1 from public.exam_questions q
      where q.set_id=new.id
      group by q.stage,lower(regexp_replace(trim(q.prompt),'\s+',' ','g'))
      having count(*)>1
    ) then raise exception 'DUPLICATE_PROMPT_IN_PAPER'; end if;
  end if;
  return new;
end;
$function$;

do $migration$
declare
  v_source_id uuid := 'dd7c1f06-716a-42af-b531-af361452430d';
  v_new_id uuid;
  v_def text;
  v_old text;
  v_new text;
begin
  create temporary table _cefr_v57_question_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  insert into public.exam_question_sets
    (track,ielts_module,level,version,title,status,published_at)
  select track,ielts_module,level,57,
         'CEFR Multilevel Full Exam — Current Official Format v57',
         'draft',null
  from public.exam_question_sets
  where id=v_source_id
  returning id into v_new_id;

  insert into _cefr_v57_question_map(old_id,new_id)
  select q.id,gen_random_uuid()
  from public.exam_questions q
  where q.set_id=v_source_id and q.stage<>'writing';

  insert into public.exam_questions
    (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
         q.prompt,q.stimulus,q.options,q.points,q.metadata
  from public.exam_questions q
  join _cefr_v57_question_map m on m.old_id=q.id;

  insert into public.exam_answer_keys
    (question_id,answer,explanation,scoring_rubric)
  select m.new_id,k.answer,k.explanation,k.scoring_rubric
  from public.exam_answer_keys k
  join _cefr_v57_question_map m on m.old_id=k.question_id;

  insert into public.exam_listening_scripts
    (set_id,part_number,part_title,part_instructions,audio_turns)
  select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
  from public.exam_listening_scripts a
  where a.set_id=v_source_id;

  update public.exam_questions
  set question_type='matching'
  where set_id=v_new_id and stage='listening' and part_number in (3,4);

  update public.exam_listening_scripts s
  set audio_turns=jsonb_set(
    s.audio_turns,'{0,text}',
    to_jsonb((s.audio_turns->0->>'text') || ' ' ||
      'All workshops are suitable for beginners, and no previous experience is needed. If you require additional support, please tell the reception team when you register so that arrangements can be made. The centre is a five-minute walk from the number 12 bus stop. Please do not bring valuable equipment, as lockers are limited. A full list of future sessions will be available on the noticeboard after the first workshop.')
  )
  where s.set_id=v_new_id and s.part_number=2;

  update public.exam_listening_scripts s
  set audio_turns=(
    select jsonb_agg(
      case t.ordinality
        when 1 then jsonb_set(t.turn,'{text}',to_jsonb((t.turn->>'text') || ' The club also organises monthly exhibitions, giving beginners a chance to share their photographs and receive friendly feedback.'))
        when 2 then jsonb_set(t.turn,'{text}',to_jsonb((t.turn->>'text') || ' We check our bicycles before longer journeys, and the group shares maps of quieter routes.'))
        when 3 then jsonb_set(t.turn,'{text}',to_jsonb((t.turn->>'text') || ' The tutor also shows us how to plan a weekly menu and store ingredients safely.'))
        when 4 then jsonb_set(t.turn,'{text}',to_jsonb((t.turn->>'text') || ' The group sometimes visits the local museum, where old maps show how the town developed.'))
        else t.turn
      end
      order by t.ordinality
    )
    from jsonb_array_elements(s.audio_turns) with ordinality as t(turn,ordinality)
  )
  where s.set_id=v_new_id and s.part_number=3;

  update public.exam_listening_scripts s
  set audio_turns=jsonb_set(
    s.audio_turns,'{0,text}',
    to_jsonb((s.audio_turns->0->>'text') || ' ' ||
      'Urban planners are increasingly using information from residents when deciding where new parks should be built. A small green space near homes can be more useful than a large park that is difficult to reach. Some cities also measure how often people use paths, sports areas and playgrounds. These observations help councils decide which facilities need repairs or extra lighting. Maintenance plans should include regular checks of trees and paths, and residents should have a simple way to report problems. In this way, parks can remain safe, attractive and useful throughout the year.')
  )
  where s.set_id=v_new_id and s.part_number=6;

  update public.exam_questions
  set stimulus=$reading1$
Scientists in the USA found that different body smells attract mosquitoes. These include natural body odour and smells from soaps. Some smells may reduce the number of bites people get in summer. Researchers found that mosquitoes preferred soap with a flowery smell. More than 60 per cent of the smells coming from our bodies come from soap. Changing the soap we use could make us less attractive to mosquitoes. Soap with no smell may also help. The researchers tested four popular soap brands on mosquitoes and compared them with the smell of people who had not washed. They placed the soapy and unwashed smells in separate cups inside a cage. The insects preferred the soapy smells. Like humans, mosquitoes seem to like flowery and fruity smells. One researcher said coconut-scented soap may be a better choice. Mosquitoes spread diseases that kill 725,000 people every year in many warm regions worldwide.
$reading1$
  where set_id=v_new_id and stage='reading' and part_number=1;

  update public.exam_questions
  set stimulus=stimulus || E'\n\n' || $reading4$
Although Wren is remembered mainly for his buildings, his scientific work continued alongside his architectural responsibilities. He used mathematical ideas to solve practical problems and was interested in how structures could remain stable over long periods. His plans were not always accepted, because rebuilding a large city required agreement from officials, landowners and local residents. Some proposals were changed or abandoned when they proved too expensive or difficult to carry out. Even so, Wren's ability to connect careful observation with imaginative design influenced later generations of architects. His career is often cited as an example of how knowledge from different fields can strengthen creative work.
$reading4$
  where set_id=v_new_id and stage='reading' and part_number=4;

  update public.exam_questions
  set stimulus=stimulus || E'\n\n' || $reading5$
Another issue is how training is organised. Some platforms offer short online courses, but workers may have to pay for them themselves and cannot always take time away from paid assignments. Trade unions and professional associations have begun to discuss ways of representing people who work independently. Possible solutions include portable benefits that follow a worker between contracts, clearer information about fees, and systems for resolving disputes. Governments must balance protection with flexibility, since many people value the freedom to choose their working hours. The long-term success of the sector will depend on whether it can provide opportunity without transferring every risk to individuals.
$reading5$
  where set_id=v_new_id and stage='reading' and part_number=5;

  with new_writing as (
    insert into public.exam_questions
      (set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
    values
      (v_new_id,'writing',1,1,'writing_task',
       $task11$
You are a member of a local sports club. You received this email from the manager:

Dear Members,

We will close the main hall for two weeks in November while the floor is repaired and new lighting is installed. During this period, some classes may move online, while others may use the outdoor area. Please tell us how the closure will affect you, what temporary activities you would prefer, and whether you have suggestions for improving the hall when it reopens.

Best wishes,
The Club Manager

Write an email to your friend, who is also a member. Tell them how the closure will affect you, which temporary activity you would prefer, and what improvement you would like to see. Write about 50 words.
$task11$,null,null,5,
       jsonb_build_object('task_label','Task 1.1 — Informal email','min_words',40,'max_words',65,'target_words',50,'genre','informal_email')),
      (v_new_id,'writing',2,2,'writing_task',
       $task12$
You are a member of a local sports club. You received this email from the manager:

Dear Members,

We will close the main hall for two weeks in November while the floor is repaired and new lighting is installed. During this period, some classes may move online, while others may use the outdoor area. Please tell us how the closure will affect you, what temporary activities you would prefer, and whether you have suggestions for improving the hall when it reopens.

Best wishes,
The Club Manager

Write an email to the club manager. Explain how the closure will affect members, recommend suitable temporary activities, and suggest one improvement for the hall. Write 120–150 words.
$task12$,null,null,5,
       jsonb_build_object('task_label','Task 1.2 — Formal email','min_words',120,'max_words',150,'target_words','120–150','genre','formal_email')),
      (v_new_id,'writing',3,3,'writing_task',
       $task2$
You are taking part in an online discussion for English learners.

The question is: “Should schools give more time to practical skills or academic subjects?”

Post your response, giving your opinion, reasons and relevant examples. Write 180–200 words.
$task2$,null,null,6,
       jsonb_build_object('task_label','Task 2 — Online discussion post','min_words',180,'max_words',200,'target_words','180–200','genre','online_discussion_post'))
    returning id,part_number
  )
  insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
  select id,'null'::jsonb,null,
    case part_number
      when 1 then jsonb_build_object(
        'task','informal_email','max_score',5,
        'criteria',jsonb_build_array('responds to the shared situation','explains personal feelings and impact','suggests a suitable temporary activity or improvement','uses a friendly informal register','communicates clearly with appropriate grammar and vocabulary'))
      when 2 then jsonb_build_object(
        'task','formal_email','max_score',5,
        'criteria',jsonb_build_array('addresses the manager and purpose clearly','covers the effect on members','recommends practical temporary arrangements','suggests a realistic improvement','uses a polite formal register with clear organisation and accurate language'))
      else jsonb_build_object(
        'task','online_discussion_post','max_score',6,
        'criteria',jsonb_build_array('answers the discussion question directly','states and maintains a clear position','develops reasons with relevant examples','uses coherent paragraphing and linking','uses a suitable online-publication style','shows appropriate vocabulary range and grammatical control'))
    end
  from new_writing;

  if (select count(*) from public.exam_questions where set_id=v_new_id)<>76 then
    raise exception 'CEFR_V57_TOTAL_QUESTION_COUNT_INVALID';
  end if;
  if (select array[
      count(*) filter(where stage='listening')::integer,
      count(*) filter(where stage='reading')::integer,
      count(*) filter(where stage='writing')::integer,
      count(*) filter(where stage='speaking')::integer
    ] from public.exam_questions where set_id=v_new_id)<>array[35,35,3,3] then
    raise exception 'CEFR_V57_STAGE_COUNTS_INVALID';
  end if;
  if (select count(*) from public.exam_questions where set_id=v_new_id and stage='listening' and part_number=3 and question_type='matching')<>4
     or (select count(*) from public.exam_questions where set_id=v_new_id and stage='listening' and part_number=4 and question_type='matching')<>5 then
    raise exception 'CEFR_V57_LISTENING_MATCHING_FORMAT_INVALID';
  end if;
  if (select count(*) from public.exam_listening_scripts where set_id=v_new_id)<>6 then
    raise exception 'CEFR_V57_AUDIO_PART_COUNT_INVALID';
  end if;
  if exists(
    select 1 from public.exam_questions q
    left join public.exam_answer_keys k on k.question_id=q.id
    where q.set_id=v_new_id and (k.question_id is null or btrim(q.prompt)='')
  ) then raise exception 'CEFR_V57_QUESTION_OR_KEY_MISSING'; end if;
  if exists(
    select 1 from public.exam_listening_scripts a
    where a.set_id=v_new_id and jsonb_array_length(a.audio_turns)=0
  ) then raise exception 'CEFR_V57_AUDIO_SCRIPT_EMPTY'; end if;
  if (select array_length(regexp_split_to_array(stimulus,'\s+'),1)
      from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=1 limit 1) not between 140 and 160 then
    raise exception 'CEFR_V57_READING_PART1_LENGTH_INVALID';
  end if;
  if (select max(array_length(regexp_split_to_array(stimulus,'\s+'),1))
      from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=4) not between 590 and 650 then
    raise exception 'CEFR_V57_READING_PART4_LENGTH_INVALID';
  end if;
  if (select max(array_length(regexp_split_to_array(stimulus,'\s+'),1))
      from public.exam_questions where set_id=v_new_id and stage='reading' and part_number=5) not between 590 and 650 then
    raise exception 'CEFR_V57_READING_PART5_LENGTH_INVALID';
  end if;
  if exists(
    select 1 from public.exam_questions where set_id=v_new_id and stage='writing'
      and coalesce((metadata->>'min_words')::integer,0)<=0
  ) then raise exception 'CEFR_V57_WRITING_WORD_LIMITS_INVALID'; end if;

  update public.exam_question_sets
  set status='published',published_at=now()
  where id=v_new_id;

  select pg_get_functiondef('public.start_full_exam(text)'::regprocedure) into v_def;
  if position('v_expected:=array[35,35,2,3];' in v_def)=0
     or position('v_parts:=array[6,5,2,3];' in v_def)=0 then
    raise exception 'START_FULL_EXAM_CEFR_COUNT_ANCHOR_NOT_FOUND';
  end if;
  v_def:=replace(v_def,'v_expected:=array[35,35,2,3];','v_expected:=array[35,35,3,3];');
  v_def:=replace(v_def,'v_parts:=array[6,5,2,3];','v_parts:=array[6,5,3,3];');
  v_old:=$anchor$
    and (select count(*) from public.exam_listening_scripts a where a.set_id=s.id)=v_required_audio_parts
$anchor$;
  v_new:=$replacement$
    and (select count(*) from public.exam_listening_scripts a where a.set_id=s.id)=v_required_audio_parts
    and (
      p_track<>'CEFR_MULTILEVEL' or s.version<57
      or (
        (select count(*) from public.exam_questions q where q.set_id=s.id and q.stage='listening' and q.part_number=3 and q.question_type='matching')=4
        and (select count(*) from public.exam_questions q where q.set_id=s.id and q.stage='listening' and q.part_number=4 and q.question_type='matching')=5
        and (select count(*) from public.exam_questions q where q.set_id=s.id and q.stage='writing')=3
      )
    )
$replacement$;
  if position(v_old in v_def)=0 then raise exception 'START_FULL_EXAM_CEFR_FORMAT_GATE_ANCHOR_NOT_FOUND'; end if;
  v_def:=replace(v_def,v_old,v_new);
  execute v_def;

  select pg_get_functiondef('public.start_full_exam_retry(uuid)'::regprocedure) into v_def;
  if position('then 75 else 85 end' in v_def)=0
     or position('array[35,35,2,3] else array[40,40,2,3] end' in v_def)=0
     or position('<>75 then' in v_def)=0 then
    raise exception 'START_FULL_EXAM_RETRY_CEFR_COUNT_ANCHOR_NOT_FOUND';
  end if;
  v_def:=replace(v_def,'then 75 else 85 end','then 76 else 85 end');
  v_def:=replace(v_def,'array[35,35,2,3] else array[40,40,2,3] end','array[35,35,3,3] else array[40,40,2,3] end');
  v_def:=replace(v_def,'<>75 then','<>76 then');
  v_old:=$retry_anchor$
    and (select count(*) from public.exam_listening_scripts a where a.set_id=s.id)=
        case when v_source.track='CEFR_MULTILEVEL' then 6 else 4 end
$retry_anchor$;
  v_new:=$retry_replacement$
    and (select count(*) from public.exam_listening_scripts a where a.set_id=s.id)=
        case when v_source.track='CEFR_MULTILEVEL' then 6 else 4 end
    and (
      v_source.track<>'CEFR_MULTILEVEL' or s.version<57
      or (
        (select count(*) from public.exam_questions q where q.set_id=s.id and q.stage='listening' and q.part_number=3 and q.question_type='matching')=4
        and (select count(*) from public.exam_questions q where q.set_id=s.id and q.stage='listening' and q.part_number=4 and q.question_type='matching')=5
        and (select count(*) from public.exam_questions q where q.set_id=s.id and q.stage='writing')=3
      )
    )
$retry_replacement$;
  if position(v_old in v_def)=0 then raise exception 'START_FULL_EXAM_RETRY_CEFR_FORMAT_GATE_ANCHOR_NOT_FOUND'; end if;
  v_def:=replace(v_def,v_old,v_new);
  execute v_def;
end;
$migration$;