do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('public.start_full_exam(text)'::regprocedure) into v_def;
  v_old := $old$    and s.version>=v_required_version$old$;
  v_new := $new$    and s.version>=v_required_version
    and s.version=(
      select max(latest.version)
      from public.exam_question_sets latest
      where latest.track=p_track
        and latest.status='published'
        and latest.ielts_module is not distinct from s.ielts_module
        and latest.version>=v_required_version
    )$new$;
  if position(v_old in v_def)=0 then raise exception 'START_FULL_EXAM_VERSION_FILTER_NOT_FOUND'; end if;
  execute replace(v_def,v_old,v_new);

  select pg_get_functiondef('public.start_full_exam_retry(uuid)'::regprocedure) into v_def;
  v_old := $old$  select s.id,s.version
    into v_set_id,v_target_version
  from public.exam_session_forms f
  join public.exam_question_sets s on s.id=f.set_id
  where f.session_id=p_source_session_id
    and s.status='published'
    and s.track=v_source.track;

  if v_set_id is null then raise exception 'SOURCE_EXAM_BANK_UNAVAILABLE'; end if;

  if v_source.track='CEFR_MULTILEVEL' and v_target_version<54 then
    select id,version into v_set_id,v_target_version
    from public.exam_question_sets
    where track='CEFR_MULTILEVEL' and status='published' and version>=54
    order by version asc limit 1;
    if v_set_id is null then raise exception 'CURRENT_EXAM_BANK_UNAVAILABLE'; end if;
  end if;$old$;
  v_new := $new$  select s.id,s.version
    into v_set_id,v_target_version
  from public.exam_question_sets s
  where s.track=v_source.track
    and s.ielts_module is not distinct from v_source.ielts_module
    and s.status='published'
    and s.version>=case when v_source.track='CEFR_MULTILEVEL' then 54 else 53 end
    and (select count(*) from public.exam_questions q where q.set_id=s.id)=
        case when v_source.track='CEFR_MULTILEVEL' then 75 else 85 end
    and (select array[
      count(*) filter(where q.stage='listening')::integer,
      count(*) filter(where q.stage='reading')::integer,
      count(*) filter(where q.stage='writing')::integer,
      count(*) filter(where q.stage='speaking')::integer
    ] from public.exam_questions q where q.set_id=s.id)=
        case when v_source.track='CEFR_MULTILEVEL' then array[35,35,2,3] else array[40,40,2,3] end
    and (select count(*) from public.exam_listening_scripts a where a.set_id=s.id)=
        case when v_source.track='CEFR_MULTILEVEL' then 6 else 4 end
    and not exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=s.id and q.stage in ('listening','reading')
        and (k.question_id is null or btrim(coalesce(q.prompt,''))='')
    )
    and not exists(
      select 1 from public.exam_questions q
      left join public.exam_answer_keys k on k.question_id=q.id
      where q.set_id=s.id and q.stage in ('writing','speaking')
        and (k.question_id is null or k.scoring_rubric is null or k.scoring_rubric='{}'::jsonb)
    )
  order by s.version desc
  limit 1;

  if v_set_id is null then raise exception 'CURRENT_EXAM_BANK_UNAVAILABLE'; end if;$new$;
  if position(v_old in v_def)=0 then raise exception 'RETRY_SOURCE_BANK_SELECTION_BLOCK_NOT_FOUND'; end if;
  execute replace(v_def,v_old,v_new);
end;
$migration$;