-- Add a script-aware, format-aware exam-bank importer for future variants.
-- Unlike the legacy importer, this accepts transcript turns and does not require
-- an uploaded audio file when device speech synthesis is the configured fallback.

create or replace function public.admin_import_exam_paper_with_scripts(
  p_track text,
  p_title text,
  p_questions jsonb,
  p_listening_scripts jsonb,
  p_publish boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_module text;
  v_level text;
  v_expected integer[];
  v_parts integer[];
  v_audio_parts integer;
  v_version integer;
  v_set_id uuid;
  v_item jsonb;
  v_question_id uuid;
  v_stage text;
  v_part integer;
  v_counts integer[];
  v_min_words integer[];
  v_script text;
  v_stimulus text;
begin
  if auth.uid() is null or not private.is_admin(auth.uid()) then
    raise exception 'ADMIN_REQUIRED';
  end if;

  if p_track is null or p_track not in ('CEFR_MULTILEVEL','IELTS') then
    raise exception 'INVALID_TRACK';
  end if;
  if p_questions is null or jsonb_typeof(p_questions)<>'array' then
    raise exception 'QUESTIONS_MUST_BE_ARRAY';
  end if;
  if p_listening_scripts is null or jsonb_typeof(p_listening_scripts)<>'array' then
    raise exception 'LISTENING_SCRIPTS_MUST_BE_ARRAY';
  end if;

  v_module:=case when p_track='IELTS' then 'ACADEMIC' else null end;
  v_level:=case when p_track='IELTS' then 'ACADEMIC' else 'MULTILEVEL' end;

  if p_track='CEFR_MULTILEVEL' then
    v_expected:=array[35,35,3,3];
    v_parts:=array[6,5,2,3];
    v_audio_parts:=6;
  else
    v_expected:=array[40,40,2,3];
    v_parts:=array[4,3,2,3];
    v_audio_parts:=4;
  end if;

  select array[
    count(*) filter(where e->>'stage'='listening')::integer,
    count(*) filter(where e->>'stage'='reading')::integer,
    count(*) filter(where e->>'stage'='writing')::integer,
    count(*) filter(where e->>'stage'='speaking')::integer
  ] into v_counts
  from jsonb_array_elements(p_questions) e;

  if v_counts<>v_expected then
    raise exception 'INVALID_QUESTION_COUNTS';
  end if;

  if (select count(*) from jsonb_array_elements(p_listening_scripts))<>v_audio_parts then
    raise exception 'INVALID_LISTENING_SCRIPT_COUNT';
  end if;

  if exists(
    select 1
    from jsonb_array_elements(p_listening_scripts) s
    where coalesce((s->>'part_number')::integer,0) not between 1 and v_audio_parts
      or coalesce(btrim(s->>'part_title'),'')=''
      or coalesce(btrim(s->>'part_instructions'),'')=''
      or jsonb_typeof(s->'audio_turns')<>'array'
      or case when jsonb_typeof(s->'audio_turns')='array' then jsonb_array_length(s->'audio_turns') else 0 end=0
  ) then
    raise exception 'INVALID_LISTENING_SCRIPT';
  end if;

  if exists(
    select 1
    from jsonb_array_elements(p_listening_scripts) s
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(s->'audio_turns')='array' then s->'audio_turns' else '[]'::jsonb end
    ) t
    where coalesce(btrim(t->>'text'),'')=''
  ) then
    raise exception 'EMPTY_AUDIO_TURN';
  end if;

  if (select count(distinct (s->>'part_number')::integer) from jsonb_array_elements(p_listening_scripts) s)<>v_audio_parts then
    raise exception 'DUPLICATE_OR_MISSING_AUDIO_PART';
  end if;

  if (select count(distinct (e->>'part_number')::integer) from jsonb_array_elements(p_questions) e where e->>'stage'='listening')<>v_parts[1]
    or (select count(distinct (e->>'part_number')::integer) from jsonb_array_elements(p_questions) e where e->>'stage'='reading')<>v_parts[2]
    or (select count(distinct (e->>'part_number')::integer) from jsonb_array_elements(p_questions) e where e->>'stage'='writing')<>v_parts[3]
    or (select count(distinct (e->>'part_number')::integer) from jsonb_array_elements(p_questions) e where e->>'stage'='speaking')<>v_parts[4] then
    raise exception 'INVALID_PART_COUNTS';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where coalesce(e->>'stage','') not in ('listening','reading','writing','speaking')
      or coalesce(e->>'question_type','') not in (
        'multiple_choice','multi_select','short_answer','true_false_not_given','yes_no_not_given',
        'matching','matching_headings','matching_information','matching_features',
        'matching_sentence_endings','matching_people','matching_statements',
        'map_label','form_completion','note_completion','table_completion',
        'flow_chart_completion','sentence_completion','summary_completion',
        'diagram_label','gap_fill','summary_gap_fill','writing_task','speaking_prompt'
      )
      or coalesce(btrim(e->>'prompt'),'')=''
      or coalesce((e->>'part_number')::integer,0)<1
      or coalesce((e->>'sequence_number')::integer,0)<1
  ) then
    raise exception 'INVALID_QUESTION_FIELDS';
  end if;

  -- Never allow the admin template's instructional placeholders to be published.
  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where coalesce(e->>'prompt','') ~* '(replace with|placeholder|lorem ipsum)'
       or coalesce(e->>'stimulus','') ~* '(replace with|placeholder|lorem ipsum)'
  ) then
    raise exception 'PLACEHOLDER_QUESTION_CONTENT';
  end if;

  if exists(
    select 1
    from jsonb_array_elements(p_listening_scripts) s
    where coalesce(s->>'part_title','') ~* '(replace with|placeholder|lorem ipsum)'
       or coalesce(s->>'part_instructions','') ~* '(replace with|placeholder|lorem ipsum)'
       or exists(
         select 1
         from jsonb_array_elements(
           case when jsonb_typeof(s->'audio_turns')='array' then s->'audio_turns' else '[]'::jsonb end
         ) t
         where coalesce(t->>'text','') ~* '(replace with|placeholder|lorem ipsum)'
       )
  ) then
    raise exception 'PLACEHOLDER_LISTENING_SCRIPT';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage' in ('listening','reading') and not (e ? 'answer')
  ) then
    raise exception 'OBJECTIVE_ANSWER_KEY_MISSING';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='reading' and coalesce(btrim(e->>'stimulus'),'')=''
  ) then
    raise exception 'READING_PASSAGE_MISSING';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='listening'
      and e->>'question_type' in (
        'short_answer','form_completion','note_completion','table_completion',
        'flow_chart_completion','sentence_completion','summary_completion',
        'diagram_label','gap_fill','summary_gap_fill'
      )
      and coalesce(btrim(e->'metadata'->>'word_limit'),'')=''
  ) then
    raise exception 'LISTENING_WORD_LIMIT_MISSING';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='listening' and e->>'question_type'='map_label'
      and not exists(
        select 1 from jsonb_array_elements(p_questions) first_q
        where first_q->>'stage'='listening'
          and (first_q->>'part_number')::integer=(e->>'part_number')::integer
          and (first_q->>'sequence_number')::integer=(
            select min((same_part->>'sequence_number')::integer)
            from jsonb_array_elements(p_questions) same_part
            where same_part->>'stage'='listening'
              and (same_part->>'part_number')::integer=(e->>'part_number')::integer
          )
          and jsonb_typeof(first_q->'metadata'->'map_layout')='array'
      )
  ) then
    raise exception 'MAP_LAYOUT_MISSING';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='listening'
      and coalesce(e->'metadata'->>'audio_path','')<>''
      and not exists(
        select 1 from storage.objects o
        where o.bucket_id='exam-listening-audio'
          and o.name=e->'metadata'->>'audio_path'
      )
  ) then
    raise exception 'LISTENING_AUDIO_FILE_NOT_FOUND';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='listening'
      and (
        coalesce(btrim(e->'scoring_rubric'->>'evidence'),'')=''
        or not exists(
          select 1
          from jsonb_array_elements(p_listening_scripts) s
          cross join lateral jsonb_array_elements(
            case when jsonb_typeof(s->'audio_turns')='array' then s->'audio_turns' else '[]'::jsonb end
          ) with ordinality as t(value,ordinality)
          where (s->>'part_number')::integer=(e->>'part_number')::integer
          group by s->>'part_number'
          having position(
            lower(e->'scoring_rubric'->>'evidence')
            in lower(string_agg(t.value->>'text',' ' order by t.ordinality))
          )>0
        )
      )
  ) then
    raise exception 'LISTENING_ANSWER_EVIDENCE_NOT_FOUND';
  end if;

  if exists(
    select 1 from jsonb_array_elements(p_questions) e
    where e->>'stage'='listening'
      and e->>'question_type'='multiple_choice'
      and (
        jsonb_typeof(e->'options')<>'array'
        or case when jsonb_typeof(e->'options')='array' then jsonb_array_length(e->'options')<2 else true end
        or not exists(
          select 1
          from jsonb_array_elements(
            case when jsonb_typeof(e->'options')='array' then e->'options' else '[]'::jsonb end
          ) option_row
          where option_row->>'value'=e->>'answer'
        )
      )
  ) then
    raise exception 'MULTIPLE_CHOICE_ANSWER_NOT_IN_OPTIONS';
  end if;

  select array_agg(coalesce((e->'metadata'->>'min_words')::integer,0) order by (e->>'sequence_number')::integer)
  into v_min_words
  from jsonb_array_elements(p_questions) e
  where e->>'stage'='writing';

  if p_track='CEFR_MULTILEVEL' and v_min_words<>array[50,120,180] then
    raise exception 'CEFR_WRITING_WORD_LIMITS_MUST_BE_50_120_180';
  elsif p_track='IELTS' and v_min_words<>array[150,250] then
    raise exception 'IELTS_WRITING_WORD_LIMITS_MUST_BE_150_250';
  end if;

  select coalesce(max(version),0)+1 into v_version
  from public.exam_question_sets
  where track=p_track and ielts_module is not distinct from v_module;

  insert into public.exam_question_sets(track,ielts_module,level,version,title,status,published_at)
  values(
    p_track,v_module,v_level,v_version,
    coalesce(nullif(p_title,''),v_level||' Full Exam'),
    'draft',null
  )
  returning id into v_set_id;

  for v_item in select value from jsonb_array_elements(p_listening_scripts)
  loop
    insert into public.exam_listening_scripts(
      set_id,part_number,part_title,part_instructions,audio_turns
    )
    values(
      v_set_id,(v_item->>'part_number')::integer,
      v_item->>'part_title',v_item->>'part_instructions',v_item->'audio_turns'
    );
  end loop;

  for v_item in select value from jsonb_array_elements(p_questions)
  loop
    v_stage:=v_item->>'stage';
    v_part:=(v_item->>'part_number')::integer;
    v_stimulus:=nullif(v_item->>'stimulus','');

    if v_stage='listening' then
      select string_agg(t.value->>'text',' ' order by t.ordinality)
      into v_script
      from public.exam_listening_scripts a
      cross join lateral jsonb_array_elements(a.audio_turns)
        with ordinality as t(value,ordinality)
      where a.set_id=v_set_id and a.part_number=v_part;
      v_stimulus:=coalesce(v_stimulus,v_script);
    end if;

    insert into public.exam_questions(
      set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata
    )
    values(
      v_set_id,v_stage,v_part,(v_item->>'sequence_number')::integer,
      v_item->>'question_type',v_item->>'prompt',v_stimulus,
      nullif(v_item->'options','null'::jsonb),
      greatest(0.01,coalesce((v_item->>'points')::numeric,1)),
      coalesce(v_item->'metadata','{}'::jsonb)
    )
    returning id into v_question_id;

    if v_stage in ('listening','reading') then
      insert into public.exam_answer_keys(question_id,answer,explanation,scoring_rubric)
      values(
        v_question_id,v_item->'answer',
        coalesce(v_item->>'explanation',''),
        coalesce(v_item->'scoring_rubric','{}'::jsonb)
      );
    end if;
  end loop;

  if p_publish then
    update public.exam_question_sets
    set status='published',published_at=now()
    where id=v_set_id;
  end if;

  return v_set_id;
end;
$function$;

revoke all on function public.admin_import_exam_paper_with_scripts(text,text,jsonb,jsonb,boolean) from public,anon;
grant execute on function public.admin_import_exam_paper_with_scripts(text,text,jsonb,jsonb,boolean) to authenticated;
