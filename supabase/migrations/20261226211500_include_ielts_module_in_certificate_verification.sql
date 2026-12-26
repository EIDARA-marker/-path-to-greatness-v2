do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('public.verify_exam_certificate(text)'::regprocedure) into v_def;
  v_old := $old$    'track', s.track,
    'completed_at', s.completed_at,$old$;
  v_new := $new$    'track', s.track,
    'ielts_module', s.ielts_module,
    'completed_at', s.completed_at,$new$;
  if position(v_old in v_def)=0 then raise exception 'CERTIFICATE_MODULE_RETURN_ANCHOR_NOT_FOUND'; end if;
  v_def:=replace(v_def,v_old,v_new);
  v_old := $old$        and earlier.track = s.track
        and earlier.question_set_version = s.question_set_version$old$;
  v_new := $new$        and earlier.track = s.track
        and earlier.ielts_module is not distinct from s.ielts_module
        and earlier.question_set_version = s.question_set_version$new$;
  if position(v_old in v_def)=0 then raise exception 'CERTIFICATE_ATTEMPT_MODULE_ANCHOR_NOT_FOUND'; end if;
  execute replace(v_def,v_old,v_new);
end;
$migration$;