-- Promote the validated IELTS Academic v50 set after restoring its four listening scripts.
-- The v50 reading bank contains 40 questions across three passages with answer keys.
DO $$
DECLARE
  v_target uuid;
  v_source uuid;
BEGIN
  SELECT id INTO v_target
  FROM public.exam_question_sets
  WHERE track='IELTS' AND ielts_module='ACADEMIC' AND version=50
  LIMIT 1;

  SELECT id INTO v_source
  FROM public.exam_question_sets
  WHERE track='IELTS' AND ielts_module='ACADEMIC' AND version=49
  LIMIT 1;

  IF v_target IS NOT NULL AND v_source IS NOT NULL THEN
    INSERT INTO public.exam_listening_scripts
      (id,set_id,part_number,part_title,part_instructions,audio_turns)
    SELECT gen_random_uuid(),v_target,src.part_number,src.part_title,src.part_instructions,src.audio_turns
    FROM public.exam_listening_scripts src
    WHERE src.set_id=v_source
      AND NOT EXISTS (
        SELECT 1 FROM public.exam_listening_scripts existing
        WHERE existing.set_id=v_target AND existing.part_number=src.part_number
      );

    UPDATE public.exam_question_sets
    SET status='published',
        published_at=COALESCE(published_at,now()),
        title='IELTS Academic · Full Mock v50 · Official Reading Structure'
    WHERE id=v_target AND status='draft';
  END IF;
END $$;
