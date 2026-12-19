-- IELTS Academic v53: attach passage-grounded evidence to all 40 Reading
-- answer keys and correct the unsupported Part 3 answer to "waste volumes".

do $ielts_v53$
declare
  v_source uuid;
  v_new uuid;
begin
  select id into v_source
  from public.exam_question_sets
  where track='IELTS' and ielts_module='ACADEMIC' and version=52 and status='published'
  limit 1;

  if v_source is null then raise exception 'IELTS_V52_SOURCE_BANK_NOT_FOUND'; end if;
  if exists(select 1 from public.exam_question_sets where track='IELTS' and ielts_module='ACADEMIC' and version=53)
    then raise exception 'IELTS_V53_ALREADY_EXISTS'; end if;

  insert into public.exam_question_sets(track,ielts_module,level,version,title,status,published_at)
  select track,ielts_module,level,53,
    'IELTS Academic Full Exam · v53 — Reading answer evidence verified',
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
    (1,1,'For much of the twentieth century, urban water policy followed a relatively simple logic: when a city needed more water, engineers looked for another source.'),
(1,2,'The timing, location and intensity of rainfall can matter just as much as the total amount.'),
(1,3,'Groundwater can be depleted if extraction exceeds natural recharge;'),
(1,4,'Public campaigns may also change everyday habits, although information alone rarely produces lasting change if people have no practical alternatives.'),
(1,5,'These systems are most effective when included during the planning stage; retrofitting old buildings may be expensive, and maintenance responsibilities must be clear.'),
(1,6,'At the same time, intense rain can overwhelm drainage systems and increase the risk of flooding.'),
(1,7,'Groundwater can be depleted if extraction exceeds natural recharge; desalination requires substantial energy and produces concentrated waste; and recycled water needs careful treatment and public confidence.'),
(1,8,'A further difficulty is that the benefits and costs of water policy are distributed unevenly.'),
(1,9,'Large projects can alter river habitats, displace communities and require energy to move water over long distances.'),
(1,10,'Parks, planted streets and shallow rain gardens allow some rainfall to soak into the ground rather than flow immediately into drains.'),
(1,11,'A further difficulty is that the benefits and costs of water policy are distributed unevenly.'),
(1,12,'Metering can help utilities identify unusual consumption, while carefully designed tariffs can encourage conservation without placing an unfair burden on low-income households.'),
(1,13,'New developments can collect rainwater from roofs for uses that do not require drinking-quality water, such as watering gardens or cleaning outdoor areas.'),
(1,14,'Some cities also publish neighbourhood-level data so residents can see whether improvements are shared fairly.'),
(2,15,'Researchers in organisational development increasingly argue that effective workplace learning requires both structured teaching and opportunities to practise, reflect and receive feedback.'),
(2,16,'Mentoring is one familiar method: a more experienced employee helps a colleague think through decisions rather than simply giving instructions.'),
(2,17,'A platform may record course completion without showing whether a skill has improved, and a large library of material can overwhelm users who do not know what is relevant.'),
(2,18,'More useful evaluation combines several forms of evidence: observed performance, the quality of completed work, feedback from colleagues and, where appropriate, changes in service outcomes.'),
(2,19,'Employees in permanent office roles may find it easier to attend courses than temporary staff or people working irregular shifts.'),
(2,20,'A worker can complete a well-designed programme, pass an assessment and still return to a workplace where there is little opportunity to use the new knowledge.'),
(2,21,'A mentor needs time and appropriate support, and a rotation can disrupt team continuity if responsibilities are not planned.'),
(2,22,'Digital tools are most effective when they are linked to clear goals and supported by human guidance.'),
(2,23,'Job shadowing allows a learner to observe how a task is performed, while project rotations expose staff to different responsibilities.'),
(2,24,'In organisations where employees are punished for admitting uncertainty, people may hide mistakes and avoid asking questions.'),
(2,25,'A platform may record course completion without showing whether a skill has improved,'),
(2,26,'Some organisations have responded by giving teams protected time for learning and by recognising mentoring as part of an employee''s workload.'),
(2,27,'Job shadowing allows a learner to observe how a task is performed,'),
(2,28,'More useful evaluation combines several forms of evidence: observed performance, the quality of completed work, feedback from colleagues and, where appropriate, changes in service outcomes.'),
(3,29,'Dunes are particularly fragile because their plants help hold loose material in place.'),
(3,30,'Dunes are particularly fragile because their plants help hold loose material in place.'),
(3,31,'Accommodation, swimming pools, restaurants and laundry services can increase demand, especially during the hottest months when local supplies may already be under stress.'),
(3,32,'Local procurement and support for independent businesses can help more of the spending circulate within the destination.'),
(3,33,'A rise in arrivals may coincide with falling water quality, damage to habitats or growing dissatisfaction among residents.'),
(3,34,'Such rules may be unpopular with workers who fear losing income, especially if they are introduced without consultation or alternatives.'),
(3,35,'If consultation takes place after the main decisions have already been made, it may increase distrust rather than build support.'),
(3,36,'There is no single model that suits every coastline.'),
(3,37,'Some destinations may reasonably accept more visitors if transport and waste systems can cope; others may need to focus on lower numbers and longer stays.'),
(3,38,'A hotel or access road may occupy only a small area, but repeated construction can fragment habitats and change the movement of sand along a coastline.'),
(3,39,'Another approach is to involve residents in decisions before major developments are approved.'),
(3,40,'Authorities increasingly examine a wider set of indicators, including the condition of beaches, waste volumes, employment stability, local purchasing and public attitudes.')
  ) as e(part_number,sequence_number,evidence)
    on e.part_number=q.part_number and e.sequence_number=q.sequence_number
  where q.set_id=v_new and q.stage='reading' and k.question_id=q.id;

  update public.exam_answer_keys k
  set answer='"waste volumes"'::jsonb,
      explanation='The passage lists waste volumes among the indicators authorities examine.',
      scoring_rubric=coalesce(k.scoring_rubric,'{}'::jsonb)
        || jsonb_build_object('evidence','Authorities increasingly examine a wider set of indicators, including the condition of beaches, waste volumes, employment stability, local purchasing and public attitudes.')
  from public.exam_questions q
  where q.set_id=v_new and q.stage='reading' and q.part_number=3
    and q.sequence_number=40 and k.question_id=q.id;

  if (select count(*) from public.exam_questions where set_id=v_new)<>85
    or (select count(*) from public.exam_answer_keys k join public.exam_questions q on q.id=k.question_id
        where q.set_id=v_new and q.stage='reading'
          and coalesce(k.scoring_rubric->>'evidence','')<>'')<>40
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
    ) then
    raise exception 'IELTS_V53_READING_EVIDENCE_VALIDATION_FAILED';
  end if;

  update public.exam_question_sets set status='published',published_at=now() where id=v_new;
end;
$ielts_v53$;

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
    v_required_version:=51;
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
