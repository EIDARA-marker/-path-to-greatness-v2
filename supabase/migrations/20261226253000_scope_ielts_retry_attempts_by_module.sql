do $migration$
declare
  v_definition text;
  v_old text := E'and question_set_version = v_target_version\n    and status = \'completed\';';
  v_new text := E'and question_set_version = v_target_version\n    and ielts_module is not distinct from v_source.ielts_module\n    and status = \'completed\';';
begin
  v_definition:=pg_get_functiondef('public.start_full_exam_retry(uuid)'::regprocedure);
  if position(v_old in v_definition)=0 then
    raise exception 'RETRY_ATTEMPT_SCOPE_ANCHOR_NOT_FOUND';
  end if;
  v_definition:=replace(v_definition,v_old,v_new);
  execute v_definition;
end;
$migration$;