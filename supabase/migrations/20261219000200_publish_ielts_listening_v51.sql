-- IELTS Academic v51: preserve the existing Reading/Writing/Speaking paper,
-- replace Listening with a bank whose prompts, answers and instructions match its audio.
-- The existing published v50 paper remains immutable and available to old sessions.

do $seed$
declare
  v_source_set uuid;
  v_new_set_id uuid;
  v_item jsonb;
  v_question_id uuid;
  v_part integer;
  v_script text;
  v_expected integer;
begin
  select id into v_source_set
  from public.exam_question_sets
  where track='IELTS' and ielts_module='ACADEMIC' and version=50 and status='published'
  limit 1;

  if v_source_set is null then
    raise exception 'IELTS_V50_SOURCE_BANK_NOT_FOUND';
  end if;

  if exists(
    select 1 from public.exam_question_sets
    where track='IELTS' and ielts_module='ACADEMIC' and version=51
  ) then
    raise exception 'IELTS_V51_ALREADY_EXISTS';
  end if;

  insert into public.exam_question_sets(
    track,ielts_module,level,version,title,status,published_at
  )
  values(
    'IELTS','ACADEMIC','ACADEMIC',51,
    'IELTS Academic Full Exam · v51 — Listening aligned',
    'draft',null
  )
  returning id into v_new_set_id;

  -- Copy the already reviewed 40 Reading questions and all Writing/Speaking tasks.
  insert into public.exam_questions(
    set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
  )
  select
    v_new_set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
  from public.exam_questions
  where set_id=v_source_set and stage<>'listening';

  insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
  select new_q.id,old_key.answer,old_key.explanation,old_key.scoring_rubric
  from public.exam_questions new_q
  join public.exam_questions old_q
    on old_q.set_id=v_source_set
   and old_q.stage=new_q.stage
   and old_q.sequence_number=new_q.sequence_number
  join public.exam_answer_keys old_key on old_key.question_id=old_q.id
  where new_q.set_id=v_new_set_id and new_q.stage<>'listening';

  -- Reuse the four existing IELTS audio scripts; their dialogue/monologue structure
  -- already follows the official four-part sequence.
  insert into public.exam_listening_scripts(
    set_id,part_number,part_title,part_instructions,audio_turns
  )
  select v_new_set_id,part_number,part_title,part_instructions,audio_turns
  from public.exam_listening_scripts
  where set_id=v_source_set
  order by part_number;

  if (select count(*) from public.exam_listening_scripts where set_id=v_new_set_id)<>4 then
    raise exception 'IELTS_V51_LISTENING_SCRIPTS_INCOMPLETE';
  end if;

  for v_item in
    select value from jsonb_array_elements($questions$[{"part_number":1,"sequence_number":1,"question_type":"form_completion","prompt":"Course type: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":"digital photography","explanation":"The caller asks about the beginner digital photography course.","scoring_rubric":{"evidence":"beginner digital photography course"}},{"part_number":1,"sequence_number":2,"question_type":"form_completion","prompt":"Surname: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":"Morgan","explanation":"The caller spells the surname Morgan.","scoring_rubric":{"evidence":"My surname is Morgan"}},{"part_number":1,"sequence_number":3,"question_type":"form_completion","prompt":"First name: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":"Daniel","explanation":"The caller gives the first name Daniel.","scoring_rubric":{"evidence":"Daniel. D A N I E L."}},{"part_number":1,"sequence_number":4,"question_type":"form_completion","prompt":"Course begins: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":["18 April","18th April","April 18"],"explanation":"The course begins on the eighteenth of April.","scoring_rubric":{"evidence":"eighteenth of April"}},{"part_number":1,"sequence_number":5,"question_type":"form_completion","prompt":"Day of the week: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":"Thursday","explanation":"The speaker confirms that the date is a Thursday.","scoring_rubric":{"evidence":"That's a Thursday"}},{"part_number":1,"sequence_number":6,"question_type":"form_completion","prompt":"Start time: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":["6.45 pm","6:45 pm","6.45pm","6:45pm"],"explanation":"A quarter to seven is 6.45 pm.","scoring_rubric":{"evidence":"6.45 pm"}},{"part_number":1,"sequence_number":7,"question_type":"form_completion","prompt":"Room: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":"3B","explanation":"The class meets in Room 3B.","scoring_rubric":{"evidence":"Room 3B"}},{"part_number":1,"sequence_number":8,"question_type":"form_completion","prompt":"Floor: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":["first floor","1st floor","first"],"explanation":"Room 3B is on the first floor.","scoring_rubric":{"evidence":"first floor"}},{"part_number":1,"sequence_number":9,"question_type":"form_completion","prompt":"Course fee: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":["72 pounds","£72","72","seventy-two pounds"],"explanation":"The full fee is seventy-two pounds.","scoring_rubric":{"evidence":"seventy-two pounds"}},{"part_number":1,"sequence_number":10,"question_type":"form_completion","prompt":"Contact number: ______","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS AND/OR A NUMBER"},"answer":["07946 218530","07946218530"],"explanation":"The caller gives the contact number 07946 218530.","scoring_rubric":{"evidence":"07946 218530"}},{"part_number":2,"sequence_number":11,"question_type":"map_label","prompt":"Information point","options":null,"points":1,"metadata":{"task_label":"MAP LABEL · 11","map_layout":[["A · Glasshouse","B · Sculpture garden","Lake"],["E · Picnic lawn","Central path","F · Café"],["Main entrance","D · Information point","C · Toilets"]]},"answer":"D","explanation":"The information point is marked D just inside the entrance.","scoring_rubric":{"evidence":"information point is marked D"}},{"part_number":2,"sequence_number":12,"question_type":"map_label","prompt":"Glasshouse","options":null,"points":1,"metadata":{"task_label":"MAP LABEL · 12"},"answer":"A","explanation":"The glasshouse is in the north-west corner at A.","scoring_rubric":{"evidence":"glasshouse is at A"}},{"part_number":2,"sequence_number":13,"question_type":"map_label","prompt":"Sculpture garden","options":null,"points":1,"metadata":{"task_label":"MAP LABEL · 13"},"answer":"B","explanation":"The sculpture garden is immediately east of the glasshouse at B.","scoring_rubric":{"evidence":"sculpture garden is at B"}},{"part_number":2,"sequence_number":14,"question_type":"map_label","prompt":"Public toilets","options":null,"points":1,"metadata":{"task_label":"MAP LABEL · 14"},"answer":"C","explanation":"The public toilets are just south of the sculpture garden at C.","scoring_rubric":{"evidence":"public toilets are at C"}},{"part_number":2,"sequence_number":15,"question_type":"map_label","prompt":"Café","options":null,"points":1,"metadata":{"task_label":"MAP LABEL · 15"},"answer":"F","explanation":"The café is on the eastern side beside the small bridge at F.","scoring_rubric":{"evidence":"café is at F"}},{"part_number":2,"sequence_number":16,"question_type":"multiple_choice","prompt":"At what time does the park open?","options":[{"label":"9.00 am","value":"A"},{"label":"9.30 am","value":"B"},{"label":"10.00 am","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 16"},"answer":"B","explanation":"The park opens at half past nine.","scoring_rubric":{"evidence":"opens every day at half past nine"}},{"part_number":2,"sequence_number":17,"question_type":"multiple_choice","prompt":"When must the last visitors leave?","options":[{"label":"5.30 pm","value":"A"},{"label":"6.00 pm","value":"B"},{"label":"6.30 pm","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 17"},"answer":"B","explanation":"Visitors are asked to leave at six.","scoring_rubric":{"evidence":"asked to leave at six"}},{"part_number":2,"sequence_number":18,"question_type":"multiple_choice","prompt":"When does the café close?","options":[{"label":"4.00 pm","value":"A"},{"label":"4.30 pm","value":"B"},{"label":"5.00 pm","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 18"},"answer":"B","explanation":"The café closes at half past four.","scoring_rubric":{"evidence":"café closes earlier, at half past four"}},{"part_number":2,"sequence_number":19,"question_type":"multiple_choice","prompt":"At what time do guided tours leave?","options":[{"label":"10.00 am","value":"A"},{"label":"10.30 am","value":"B"},{"label":"11.00 am","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 19"},"answer":"C","explanation":"Guided tours leave at eleven o'clock.","scoring_rubric":{"evidence":"Guided tours leave from the information point at eleven o'clock"}},{"part_number":2,"sequence_number":20,"question_type":"multiple_choice","prompt":"How long does a guided tour last?","options":[{"label":"30 minutes","value":"A"},{"label":"45 minutes","value":"B"},{"label":"60 minutes","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 20"},"answer":"B","explanation":"Each guided tour lasts about forty-five minutes.","scoring_rubric":{"evidence":"last about forty-five minutes"}},{"part_number":3,"sequence_number":21,"question_type":"multiple_choice","prompt":"What change did the students make to their research question?","options":[{"label":"They focused on how gardens affect people's use of public space.","value":"A"},{"label":"They compared the cost of different garden plants.","value":"B"},{"label":"They studied the income of local garden shops.","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 21"},"answer":"A","explanation":"They narrowed the project to the effect of gardens on people's use of public space.","scoring_rubric":{"evidence":"focus on how these gardens affect people's use of public space"}},{"part_number":3,"sequence_number":22,"question_type":"multiple_choice","prompt":"What problem did they identify with their planned sample?","options":[{"label":"It included too many garden managers.","value":"A"},{"label":"It could produce unrepresentative results.","value":"B"},{"label":"It was too expensive to organise.","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 22"},"answer":"B","explanation":"Most visitors came at weekends, which could make the sample unrepresentative.","scoring_rubric":{"evidence":"That could make our results unrepresentative"}},{"part_number":3,"sequence_number":23,"question_type":"multiple_choice","prompt":"Who did the supervisor suggest interviewing in addition to visitors?","options":[{"label":"Local shop owners","value":"A"},{"label":"Garden managers","value":"B"},{"label":"City transport officers","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 23"},"answer":"B","explanation":"The supervisor suggested interviewing the garden managers as well.","scoring_rubric":{"evidence":"interviewing the garden managers"}},{"part_number":3,"sequence_number":24,"question_type":"multiple_choice","prompt":"Which source had the students used to find historical information about the gardens?","options":[{"label":"Local council planning records","value":"A"},{"label":"Personal blogs","value":"B"},{"label":"Commercial gardening catalogues","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 24"},"answer":"A","explanation":"The students found local council planning records.","scoring_rubric":{"evidence":"local council planning records"}},{"part_number":3,"sequence_number":25,"question_type":"multiple_choice","prompt":"How did the students decide to present their findings?","options":[{"label":"As a long written report","value":"A"},{"label":"As a short presentation with charts","value":"B"},{"label":"As a recorded group interview","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 25"},"answer":"B","explanation":"The department recommended a short presentation with a few charts.","scoring_rubric":{"evidence":"short presentation with a few charts"}},{"part_number":3,"sequence_number":26,"question_type":"multiple_choice","prompt":"When is the presentation scheduled?","options":[{"label":"10 May","value":"A"},{"label":"12 May","value":"B"},{"label":"14 May","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 26"},"answer":"B","explanation":"The presentation is scheduled for the twelfth of May.","scoring_rubric":{"evidence":"twelfth of May"}},{"part_number":3,"sequence_number":27,"question_type":"multiple_choice","prompt":"When must the final slides be sent to the tutor?","options":[{"label":"10 May","value":"A"},{"label":"11 May","value":"B"},{"label":"12 May","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 27"},"answer":"A","explanation":"The slides are due two days before 12 May, on 10 May.","scoring_rubric":{"evidence":"two days before that"}},{"part_number":3,"sequence_number":28,"question_type":"multiple_choice","prompt":"Which limitation do the students mention first?","options":[{"label":"The number of gardens is small.","value":"A"},{"label":"They could not interview any visitors.","value":"B"},{"label":"The planning records are unavailable.","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 28"},"answer":"A","explanation":"They first mention that the number of gardens is quite small.","scoring_rubric":{"evidence":"number of gardens is quite small"}},{"part_number":3,"sequence_number":29,"question_type":"multiple_choice","prompt":"What do the students say their interviews can demonstrate?","options":[{"label":"That the gardens caused every reported change","value":"A"},{"label":"People's views about the gardens","value":"B"},{"label":"The exact long-term effect on property prices","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 29"},"answer":"B","explanation":"They say interviews represent people's views rather than proving causation.","scoring_rubric":{"evidence":"represent people's views"}},{"part_number":3,"sequence_number":30,"question_type":"multiple_choice","prompt":"What does the tutor say a careful conclusion will do?","options":[{"label":"Make the project stronger","value":"A"},{"label":"Allow the students to remove the charts","value":"B"},{"label":"Change the presentation date","value":"C"}],"points":1,"metadata":{"task_label":"MULTIPLE CHOICE · 30"},"answer":"A","explanation":"The tutor says that a careful conclusion will strengthen the project.","scoring_rubric":{"evidence":"strengthen the project"}},{"part_number":4,"sequence_number":31,"question_type":"note_completion","prompt":"One immediate benefit of trees in cities is ______.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"shade","explanation":"Tree canopies provide shade.","scoring_rubric":{"evidence":"One of the most immediate benefits is shade"}},{"part_number":4,"sequence_number":32,"question_type":"note_completion","prompt":"Tree canopies reduce the amount of ______ reaching pavements and buildings.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"direct sunlight","explanation":"Canopies reduce direct sunlight reaching surfaces.","scoring_rubric":{"evidence":"reduce the amount of direct sunlight reaching them"}},{"part_number":4,"sequence_number":33,"question_type":"note_completion","prompt":"The first complete tree inventory was carried out in ______.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"1998","explanation":"The first complete inventory took place in 1998.","scoring_rubric":{"evidence":"first complete inventory was carried out in 1998"}},{"part_number":4,"sequence_number":34,"question_type":"note_completion","prompt":"Leaves capture some ______ from the air.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"airborne particles","explanation":"Leaves capture airborne particles.","scoring_rubric":{"evidence":"Leaves capture some airborne particles"}},{"part_number":4,"sequence_number":35,"question_type":"note_completion","prompt":"Soil around tree roots can absorb ______.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"rainfall","explanation":"Soil around roots absorbs rainfall.","scoring_rubric":{"evidence":"soil around tree roots can absorb rainfall"}},{"part_number":4,"sequence_number":36,"question_type":"note_completion","prompt":"Healthy soil reduces the amount of water entering ______ at once.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"drains","explanation":"The soil reduces the amount of water entering drains at once.","scoring_rubric":{"evidence":"reduce the amount of water entering drains at once"}},{"part_number":4,"sequence_number":37,"question_type":"note_completion","prompt":"Healthy root systems help keep the ______ stable.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"soil","explanation":"Root systems help keep soil stable.","scoring_rubric":{"evidence":"root systems also help keep the soil stable"}},{"part_number":4,"sequence_number":38,"question_type":"note_completion","prompt":"Cities can increase biodiversity by planting a mixture of ______.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"native species","explanation":"A mixture of native species can increase biodiversity.","scoring_rubric":{"evidence":"mixture of native species"}},{"part_number":4,"sequence_number":39,"question_type":"note_completion","prompt":"A varied planting programme is more resilient to ______.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"disease","explanation":"Varied planting is generally more resilient to disease.","scoring_rubric":{"evidence":"more resilient to disease"}},{"part_number":4,"sequence_number":40,"question_type":"note_completion","prompt":"Tree records should include health, age and ______.","options":null,"points":1,"metadata":{"word_limit":"NO MORE THAN TWO WORDS"},"answer":"location","explanation":"Authorities need records of tree health, age and location.","scoring_rubric":{"evidence":"tree health, age and location"}}]$questions$::jsonb)
  loop
    v_part:=(v_item->>'part_number')::integer;

    if coalesce(v_item->>'question_type','') not in (
      'multiple_choice','map_label','form_completion','note_completion'
    ) then
      raise exception 'IELTS_V51_UNSUPPORTED_LISTENING_TYPE';
    end if;

    if coalesce(btrim(v_item->>'prompt'),'')='' or not (v_item ? 'answer') then
      raise exception 'IELTS_V51_QUESTION_OR_ANSWER_MISSING';
    end if;

    select string_agg(turn.value->>'text',' ' order by turn.ordinality)
      into v_script
    from public.exam_listening_scripts audio
    cross join lateral jsonb_array_elements(audio.audio_turns)
      with ordinality as turn(value,ordinality)
    where audio.set_id=v_new_set_id and audio.part_number=v_part;

    if coalesce(v_script,'')='' then
      raise exception 'IELTS_V51_AUDIO_SCRIPT_NOT_FOUND_FOR_PART_%',v_part;
    end if;

    insert into public.exam_questions(
      set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
    )
    values(
      v_new_set_id,'listening',v_part,(v_item->>'sequence_number')::integer,
      v_item->>'question_type',v_item->>'prompt',v_script,
      nullif(v_item->'options','null'::jsonb),
      greatest(0.01,coalesce((v_item->>'points')::numeric,1)),
      coalesce(v_item->'metadata','{}'::jsonb)
    )
    returning id into v_question_id;

    insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
    values(
      v_question_id,v_item->'answer',
      coalesce(v_item->>'explanation',''),
      coalesce(v_item->'scoring_rubric','{}'::jsonb)
    );
  end loop;

  if (select count(*) from public.exam_questions where set_id=v_new_set_id and stage='listening')<>40 then
    raise exception 'IELTS_V51_LISTENING_COUNT_INVALID';
  end if;

  if exists(
    select 1
    from public.exam_questions q
    join public.exam_answer_keys k on k.question_id=q.id
    join public.exam_listening_scripts audio
      on audio.set_id=q.set_id and audio.part_number=q.part_number
    cross join lateral (
      select string_agg(turn.value->>'text',' ' order by turn.ordinality) as transcript
      from jsonb_array_elements(audio.audio_turns)
        with ordinality as turn(value,ordinality)
    ) script_text
    where q.set_id=v_new_set_id and q.stage='listening'
      and (
        coalesce(k.scoring_rubric->>'evidence','')=''
        or position(lower(k.scoring_rubric->>'evidence') in lower(coalesce(script_text.transcript,'')))=0
      )
  ) then
    raise exception 'IELTS_V51_ANSWER_EVIDENCE_NOT_FOUND_IN_AUDIO';
  end if;

  if exists(
    select 1
    from public.exam_questions q
    join public.exam_answer_keys k on k.question_id=q.id
    where q.set_id=v_new_set_id and q.stage='listening'
      and q.question_type='multiple_choice'
      and (
        jsonb_typeof(q.options)<>'array'
        or jsonb_array_length(q.options)<>3
        or not exists(
          select 1 from jsonb_array_elements(q.options) option_row
          where option_row->>'value'=k.answer #>> '{}'
        )
      )
  ) then
    raise exception 'IELTS_V51_MULTIPLE_CHOICE_KEY_INVALID';
  end if;

  if exists(
    select 1 from public.exam_questions q
    where q.set_id=v_new_set_id and q.stage='listening'
      and q.sequence_number not between 1 and 40
  ) then
    raise exception 'IELTS_V51_SEQUENCE_INVALID';
  end if;

  -- Publishing invokes the database's existing total, part-distribution,
  -- answer-key, prompt and duplicate-paper checks.
  update public.exam_question_sets
  set status='published',published_at=now()
  where id=v_new_set_id;
end;
$seed$;

-- CEFR continues using v50; IELTS now starts from the corrected v51 paper.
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
    v_required_version:=50;
  else
    v_expected:=array[40,40,2,3];
    v_parts:=array[4,3,2,3];
    v_duration:=1800;
    v_required_audio_parts:=4;
    v_required_version:=51;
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
