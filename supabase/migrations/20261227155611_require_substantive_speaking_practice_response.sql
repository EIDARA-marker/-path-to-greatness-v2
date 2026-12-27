CREATE OR REPLACE FUNCTION private.guard_practice_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_word_count integer;
BEGIN
  new.response_text := btrim(coalesce(new.response_text,''));
  IF new.response_text='' THEN
    RAISE EXCEPTION 'SUBMISSION_TEXT_REQUIRED' USING errcode='23514';
  END IF;

  v_word_count := cardinality(regexp_split_to_array(new.response_text,'\s+'));

  IF tg_table_name='writing_submissions' THEN
    new.word_count := v_word_count;
  ELSIF tg_table_name='speaking_submissions' AND v_word_count < 3 THEN
    RAISE EXCEPTION 'SPEAKING_RESPONSE_TOO_SHORT' USING errcode='23514';
  END IF;

  new.submitted_at := now();
  RETURN new;
END;
$function$;
