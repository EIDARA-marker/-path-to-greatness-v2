-- Persist post-assessment exam feedback and preserve legacy spaced-repetition items.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='exam_attempts' AND policyname='exam_attempts_update_own'
  ) THEN
    CREATE POLICY exam_attempts_update_own
      ON public.exam_attempts
      FOR UPDATE
      TO authenticated
      USING (user_id = (SELECT auth.uid()))
      WITH CHECK (user_id = (SELECT auth.uid()));
  END IF;
END $$;

INSERT INTO public.learning_review_items
  (user_id, skill, source_id, prompt, answer, explanation, due_at, interval_days, repetitions, ease_factor, last_reviewed_at, metadata)
SELECT
  rq.user_id,
  CASE WHEN rq.item_type='vocabulary' THEN 'vocabulary' ELSE 'grammar' END,
  rq.item_id::text,
  CASE WHEN rq.item_type='vocabulary' THEN COALESCE(vw.word,'') ELSE COALESCE(gt.title,'') END,
  CASE WHEN rq.item_type='vocabulary' THEN COALESCE(vw.translation_uz,'') ELSE COALESCE(gt.explanation_uz,'') END,
  CASE WHEN rq.item_type='vocabulary' THEN COALESCE(vw.example_en,'') ELSE '' END,
  rq.due_at, rq.interval_days, rq.repetitions, rq.ease_factor, rq.last_reviewed_at,
  jsonb_build_object('migrated_from','review_queue','legacy_review_queue_id',rq.id)
FROM public.review_queue rq
LEFT JOIN public.vocab_words vw ON rq.item_type='vocabulary' AND vw.id=rq.item_id
LEFT JOIN public.grammar_topics gt ON rq.item_type='grammar' AND gt.id=rq.item_id
WHERE rq.item_type IN ('vocabulary','grammar')
  AND (
    (rq.item_type='vocabulary' AND COALESCE(vw.word,'')<>'' AND COALESCE(vw.translation_uz,'')<>'')
    OR
    (rq.item_type='grammar' AND COALESCE(gt.title,'')<>'' AND COALESCE(gt.explanation_uz,'')<>'')
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.learning_review_items lri
    WHERE lri.user_id=rq.user_id
      AND lri.skill=CASE WHEN rq.item_type='vocabulary' THEN 'vocabulary' ELSE 'grammar' END
      AND lri.source_id=rq.item_id::text
      AND lri.metadata->>'legacy_review_queue_id'=rq.id::text
  );
