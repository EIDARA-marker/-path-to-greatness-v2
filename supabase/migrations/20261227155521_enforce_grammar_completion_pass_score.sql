CREATE OR REPLACE FUNCTION private.guard_lesson_progress_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF new.lesson_kind='grammar' THEN
    IF NOT EXISTS (SELECT 1 FROM public.grammar_topics t WHERE t.id=new.lesson_id) THEN
      RAISE EXCEPTION 'GRAMMAR_TOPIC_NOT_FOUND' USING errcode='23503';
    END IF;
    IF new.status='completed' AND (new.score IS NULL OR new.score < 80) THEN
      RAISE EXCEPTION 'GRAMMAR_PASS_SCORE_REQUIRED' USING errcode='23514';
    END IF;
  ELSIF new.lesson_kind='vocabulary' THEN
    IF NOT EXISTS (SELECT 1 FROM public.vocab_words w WHERE w.id=new.lesson_id) THEN
      RAISE EXCEPTION 'VOCABULARY_WORD_NOT_FOUND' USING errcode='23503';
    END IF;
  ELSE
    RAISE EXCEPTION 'INVALID_LESSON_KIND' USING errcode='23514';
  END IF;

  IF new.score IS NOT NULL AND (new.score < 0 OR new.score > 100) THEN
    RAISE EXCEPTION 'LESSON_SCORE_OUT_OF_RANGE' USING errcode='23514';
  END IF;

  IF tg_op='UPDATE' AND old.status='completed' THEN
    new.status := 'completed';
    new.completed_at := old.completed_at;
  ELSIF new.status='completed' THEN
    new.completed_at := now();
  ELSE
    new.completed_at := NULL;
  END IF;

  new.last_seen_at := now();
  RETURN new;
END;
$function$;
