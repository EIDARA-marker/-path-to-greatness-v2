-- CEFR Multilevel v52: add evidence to every Reading key and correct
-- three answer-key errors in the Christopher Wren passage.

do $cefr_v52$
declare
  v_source uuid;
  v_new uuid;
begin
  select id into v_source from public.exam_question_sets
  where track='CEFR_MULTILEVEL' and version=51 and status='published' limit 1;
  if v_source is null then raise exception 'CEFR_V51_SOURCE_BANK_NOT_FOUND'; end if;
  if exists(select 1 from public.exam_question_sets where track='CEFR_MULTILEVEL' and version=52)
    then raise exception 'CEFR_V52_ALREADY_EXISTS'; end if;

  insert into public.exam_question_sets(track,ielts_module,level,version,title,status,published_at)
  select track,ielts_module,level,52,
    'CEFR Multilevel Full Exam · v52 — Reading answer evidence verified',
    'draft',null
  from public.exam_question_sets where id=v_source
  returning id into v_new;

  insert into public.exam_listening_scripts(set_id,part_number,part_title,part_instructions,audio_turns)
  select v_new,part_number,part_title,part_instructions,audio_turns
  from public.exam_listening_scripts where set_id=v_source;

  insert into public.exam_questions(set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
  select v_new,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
  from public.exam_questions where set_id=v_source;

  insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
  select new_q.id,old_key.answer,old_key.explanation,old_key.scoring_rubric
  from public.exam_questions new_q
  join public.exam_questions old_q
    on old_q.set_id=v_source and old_q.stage=new_q.stage
   and old_q.sequence_number=new_q.sequence_number
  join public.exam_answer_keys old_key on old_key.question_id=old_q.id
  where new_q.set_id=v_new;

  update public.exam_answer_keys k
  set scoring_rubric=coalesce(k.scoring_rubric,'{}'::jsonb)
      || jsonb_build_object('evidence',e.evidence)
  from public.exam_questions q
  join (values
    (1,1,'Mosquitoes like some people more than others.'),
(1,2,'This includes our natural body odour and smells from soaps.'),
(1,3,'The researchers said mosquitoes preferred soap with a flowery smell.'),
(1,4,'The researchers tested four popular brands of soap on mosquitoes.'),
(1,5,'The researchers said mosquitoes preferred soap with a flowery smell.'),
(1,6,'The diseases they carry kill 725,000'),
(2,7,'Every month, we organize park and street clean-ups to keep our town green and clean.'),
(2,8,'members learn to cook dishes from countries like Italy, Japan, and Morocco.'),
(2,9,'Help young children with reading and homework after school.'),
(2,10,'This group is for complete beginners who want to try drawing, sketching, and watercolors in a fun, friendly environment.'),
(2,11,'Every Saturday and Sunday, this group meets for bike rides around the countryside.'),
(2,12,'We welcome new actors and offer weekly drama workshops to build acting and confidence skills.'),
(2,13,'Our team supports the local animal shelter by feeding, cleaning, and playing with the animals.'),
(2,14,'This club is for people who like to learn practical DIY skills while having fun.'),
(3,15,'Jeremy Sanders and his colleagues at the University of Cambridge have designed and synthesized a large cyclic'),
(3,16,'Sanders and his colleagues have used their receptor to speed up and control the products of the so-called Diels-Alder reaction, a mainstay of chemical synthesis.'),
(3,17,'The researchers, therefore, designed their receptor so that it would hold the diene and dienophile, via the pyridine (Py) groups, in the right positions to react quickly.'),
(3,18,'Normally, Diels-Alder reactions produce a mixture of two products.'),
(3,19,'Sanders hopes to modify the receptor to bring together in the cavity two molecules that do not normally react.'),
(3,20,'large quantities of the receptor are needed to make a significant difference to the speed of a reaction.'),
(4,21,'he was a rather fragile child who received private lessons from tutors and his father at home.'),
(4,22,'He was responsible for delivering weekly speeches in both Latin and English, which were open to anyone free of charge.'),
(4,23,'including optics, mechanics, medicine, and meteorology.'),
(4,24,'For well-educated gentlemen like Wren, architecture was considered more of a refined hobby than a career.'),
(4,25,'which were open to anyone free of charge.'),
(4,26,'His lectures attracted great attention and led to the creation of the Royal Society — the first official scientific organization in England.'),
(4,27,'The project took 35 years to complete, and fittingly, the final stone was laid by Wren''s son.'),
(4,28,'The construction of St Paul''s Cathedral began in 1675 when Wren was 43 years old.'),
(4,29,'His gravestone bears a Latin inscription that translates: "If you seek his monument, look around you."'),
(5,30,'Workers can choose when, where, and how much they work.'),
(5,31,'This classification means they typically do not receive paid leave, or retirement contributions.'),
(5,32,'The legal status of gig workers has been a contentious issue.'),
(5,33,'these platforms often charge fees and commissions, which can reduce the overall earnings of gig workers.'),
(5,34,'This classification means they typically do not receive paid leave, or retirement contributions.'),
(5,35,'However, the lack of benefits and protections for gig workers became more apparent, prompting calls for reform and better support for this workforce.')
  ) as e(part_number,sequence_number,evidence)
    on e.part_number=q.part_number and e.sequence_number=q.sequence_number
  where q.set_id=v_new and q.stage='reading' and k.question_id=q.id;

  update public.exam_answer_keys k
  set answer='"FALSE"'::jsonb,
      explanation='Wren had already attracted great attention through his scientific lectures before the Great Fire; therefore the word “only” makes the statement false.'
  from public.exam_questions q
  where q.set_id=v_new and q.stage='reading' and q.part_number=4 and q.sequence_number=26
    and k.question_id=q.id;

  update public.exam_answer_keys k
  set answer='"TRUE"'::jsonb,
      explanation='Construction began in 1675 and took 35 years, finishing around 1710. Wren died in 1723, so it was completed during his lifetime.'
  from public.exam_questions q
  where q.set_id=v_new and q.stage='reading' and q.part_number=4 and q.sequence_number=27
    and k.question_id=q.id;

  update public.exam_answer_keys k
  set answer='"FALSE"'::jsonb,
      explanation='The cathedral construction began in 1675. The passage says it later hosted services marking the end of both World Wars; it was not built to commemorate the First World War.'
  from public.exam_questions q
  where q.set_id=v_new and q.stage='reading' and q.part_number=4 and q.sequence_number=28
    and k.question_id=q.id;

  if (select count(*) from public.exam_questions where set_id=v_new)<>76
    or (select count(*) from public.exam_answer_keys k join public.exam_questions q on q.id=k.question_id
        where q.set_id=v_new and q.stage='reading'
          and coalesce(k.scoring_rubric->>'evidence','')<>'')<>35
    or exists(
      select 1 from public.exam_questions q
      join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=v_new and q.stage='reading'
        and position(lower(k.scoring_rubric->>'evidence') in lower(q.stimulus))=0
    )
    or exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=v_new and q.stage in ('listening','reading') and k.question_id is null
    )
    or (select count(*) from public.exam_answer_keys k join public.exam_questions q on q.id=k.question_id
        where q.set_id=v_new and q.stage='reading' and q.part_number=4 and q.sequence_number in (26,27,28)
          and k.answer in ('"TRUE"'::jsonb,'"FALSE"'::jsonb))<>3 then
    raise exception 'CEFR_V52_READING_VALIDATION_FAILED';
  end if;

  update public.exam_question_sets set status='published',published_at=now() where id=v_new;
end;
$cefr_v52$;

create or replace function public.start_full_exam(p_track text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_module text;
  v_set public.exam_question_sets%rowtype;
  v_session uuid;
  v_expected integer[];
  v_parts integer[];
  v_duration integer := 2700;
  v_required_audio_parts integer;
  v_required_version integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_track not in ('CEFR_MULTILEVEL','IELTS') then raise exception 'INVALID_TRACK'; end if;
  v_module := case when p_track='IELTS' then 'ACADEMIC' else null end;
  if exists(
    select 1 from public.exam_mode_sessions s
    where s.user_id=auth.uid() and s.status in ('in_progress','awaiting_speaking')
  ) then
    raise exception 'ACTIVE_EXAM_EXISTS';
  end if;

  if p_track='CEFR_MULTILEVEL' then
    v_expected:=array[35,35,3,3];
    v_parts:=array[6,5,2,3];
    v_duration:=2700;
    v_required_audio_parts:=6;
    v_required_version:=52;
  else
    v_expected:=array[40,40,2,3];
    v_parts:=array[4,3,2,3];
    v_duration:=1800;
    v_required_audio_parts:=4;
    v_required_version:=53;
  end if;

  select s.* into v_set
  from public.exam_question_sets s
  where s.track=p_track
    and s.ielts_module is not distinct from v_module
    and s.status='published'
    and s.version>=v_required_version
    and (
      select array[
        count(*) filter(where q.stage='listening')::integer,
        count(*) filter(where q.stage='reading')::integer,
        count(*) filter(where q.stage='writing')::integer,
        count(*) filter(where q.stage='speaking')::integer
      ]
      from public.exam_questions q where q.set_id=s.id
    )=v_expected
    and (select count(distinct q.part_number) from public.exam_questions q where q.set_id=s.id and q.stage='listening')=v_parts[1]
    and (select count(distinct q.part_number) from public.exam_questions q where q.set_id=s.id and q.stage='reading')=v_parts[2]
    and (select count(distinct q.part_number) from public.exam_questions q where q.set_id=s.id and q.stage='writing')=v_parts[3]
    and (select count(distinct q.part_number) from public.exam_questions q where q.set_id=s.id and q.stage='speaking')=v_parts[4]
    and (select count(*) from public.exam_listening_scripts a where a.set_id=s.id)=v_required_audio_parts
    and not exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=s.id and q.stage in ('listening','reading') and k.question_id is null
    )
    and not exists(
      select 1 from public.exam_questions q
      where q.set_id=s.id and q.stage='listening' and coalesce(q.stimulus,'')=''
    )
    and not exists(
      select 1 from public.exam_mode_sessions done
      where done.user_id=auth.uid()
        and done.track=p_track
        and done.status='completed'
        and done.question_set_version=s.version
    )
  order by s.version asc
  limit 1;

  if not found then
    if exists(
      select 1 from public.exam_question_sets s
      where s.track=p_track
        and s.ielts_module is not distinct from v_module
        and s.status='published'
        and s.version>=v_required_version
    ) then
      raise exception 'ALL_VARIANTS_COMPLETED';
    end if;
    raise exception 'NO_PUBLISHED_EXAM_BANK';
  end if;

  insert into public.exam_mode_sessions(
    user_id,track,ielts_module,status,current_stage,stage_progress,
    started_at,stage_started_at,stage_deadline,question_set_version
  )
  values(
    auth.uid(),p_track,v_module,'in_progress','listening','{}'::jsonb,
    now(),now(),now()+make_interval(secs=>v_duration),v_set.version
  )
  returning id into v_session;

  insert into public.exam_session_forms(session_id,set_id)
  values(v_session,v_set.id);

  return v_session;
end;
$function$;

revoke all on function public.start_full_exam(text) from public,anon;
grant execute on function public.start_full_exam(text) to authenticated;
