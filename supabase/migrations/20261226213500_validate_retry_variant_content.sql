do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('public.start_full_exam_retry(uuid)'::regprocedure) into v_def;
  v_old := $old$    and not exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=s.id and q.stage in ('writing','speaking')
        and (k.question_id is null or k.scoring_rubric is null or k.scoring_rubric='{}'::jsonb)
    )
  order by s.version desc$old$;
  v_new := $new$    and not exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=s.id and q.stage in ('writing','speaking')
        and (k.question_id is null or k.scoring_rubric is null or k.scoring_rubric='{}'::jsonb)
    )
    and not exists(
      select 1 from public.exam_questions q
      where q.set_id=s.id and q.stage='writing'
        and coalesce((q.metadata->>'min_words')::integer,0)<=0
    )
    and not exists(
      select 1 from public.exam_questions q
      where q.set_id=s.id and q.stage='listening'
        and q.question_type in ('note_completion','form_completion','short_answer','sentence_completion','summary_completion','table_completion','flow_chart_completion','gap_fill','summary_gap_fill')
        and nullif(q.metadata->>'word_limit','') is null
        and coalesce(q.metadata->>'part_instructions','') !~* 'ONE WORD OR A NUMBER|NO MORE THAN'
    )
    and not exists(
      select 1 from public.exam_listening_scripts a
      where a.set_id=s.id
        and case when jsonb_typeof(a.audio_turns)='array' then jsonb_array_length(a.audio_turns)=0 else true end
    )
    and (
      v_source.track<>'IELTS' or v_source.ielts_module<>'ACADEMIC'
      or exists(select 1 from public.exam_questions q where q.set_id=s.id and q.stage='writing' and q.part_number=1 and q.metadata ? 'chart_data')
    )
    and (
      v_source.track<>'IELTS' or v_source.ielts_module<>'GENERAL_TRAINING'
      or exists(select 1 from public.exam_questions q where q.set_id=s.id and q.stage='writing' and q.part_number=1 and q.prompt ilike '%letter%')
    )
  order by s.version desc$new$;
  if position(v_old in v_def)=0 then raise exception 'RETRY_CONTENT_VALIDATION_ANCHOR_NOT_FOUND'; end if;
  execute replace(v_def,v_old,v_new);
end;
$migration$;