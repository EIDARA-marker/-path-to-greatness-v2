CREATE OR REPLACE FUNCTION public.battle_get_question(p_room_id uuid, p_question_order integer)
RETURNS TABLE(question_id bigint, question_order integer, prompt text, choices jsonb, points integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_q public.battle_room_questions%rowtype;
  v_answered integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.battle_room_players rp
    WHERE rp.room_id = p_room_id
      AND rp.user_id = auth.uid()
      AND rp.finished_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Player is not active in this match';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.battle_rooms r
    WHERE r.id = p_room_id
      AND r.status = 'in_progress'
  ) THEN
    RAISE EXCEPTION 'Match is not active';
  END IF;

  SELECT count(*)::integer
  INTO v_answered
  FROM public.battle_answers a
  WHERE a.room_id = p_room_id
    AND a.user_id = auth.uid();

  IF p_question_order IS DISTINCT FROM v_answered + 1 THEN
    RAISE EXCEPTION 'Only the next unanswered question can be opened';
  END IF;

  SELECT *
  INTO v_q
  FROM public.battle_room_questions q
  WHERE q.room_id = p_room_id
    AND q.question_order = p_question_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found';
  END IF;

  INSERT INTO public.battle_question_views(room_id, question_id, user_id)
  VALUES (p_room_id, v_q.id, auth.uid())
  ON CONFLICT DO NOTHING;

  RETURN QUERY
  SELECT v_q.id, v_q.question_order, v_q.prompt, v_q.choices, v_q.points;
END;
$function$;

CREATE OR REPLACE FUNCTION public.battle_peek_question(p_room_id uuid, p_question_order integer)
RETURNS TABLE(question_id bigint, question_order integer, prompt text, choices jsonb, points integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_answered integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.battle_room_players rp
    JOIN public.battle_rooms r ON r.id = rp.room_id
    WHERE rp.room_id = p_room_id
      AND rp.user_id = v_uid
      AND rp.finished_at IS NULL
      AND r.status = 'in_progress'
  ) THEN
    RETURN;
  END IF;

  SELECT count(*)::integer
  INTO v_answered
  FROM public.battle_answers a
  WHERE a.room_id = p_room_id
    AND a.user_id = v_uid;

  -- Prefetch is limited to one question ahead, and only after the current
  -- question has actually been opened by this player.
  IF NOT EXISTS (
    SELECT 1
    FROM public.battle_question_views v
    JOIN public.battle_room_questions current_q
      ON current_q.id = v.question_id
     AND current_q.room_id = v.room_id
    WHERE v.room_id = p_room_id
      AND v.user_id = v_uid
      AND current_q.question_order = v_answered + 1
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT q.id, q.question_order, q.prompt, q.choices, q.points
  FROM public.battle_room_questions q
  WHERE q.room_id = p_room_id
    AND q.question_order = v_answered + 2
    AND p_question_order = v_answered + 2;
END;
$function$;

CREATE OR REPLACE FUNCTION public.battle_submit_answer(
  p_room_id uuid,
  p_question_id bigint,
  p_answer text
)
RETURNS TABLE(is_correct boolean, points_awarded integer, elapsed_ms integer, explanation_uz text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_q public.battle_room_questions%rowtype;
  v_key text;
  v_opened timestamptz;
  v_elapsed integer;
  v_limit integer;
  v_answered integer;
  v_correct boolean;
  v_points integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  IF p_answer IS NULL OR char_length(trim(p_answer)) NOT BETWEEN 1 AND 300 THEN
    RAISE EXCEPTION 'Invalid answer';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.battle_room_players rp
    WHERE rp.room_id = p_room_id
      AND rp.user_id = auth.uid()
      AND rp.finished_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Player is not active in this match';
  END IF;

  SELECT q.*
  INTO v_q
  FROM public.battle_room_questions q
  WHERE q.id = p_question_id
    AND q.room_id = p_room_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found';
  END IF;

  SELECT count(*)::integer
  INTO v_answered
  FROM public.battle_answers a
  WHERE a.room_id = p_room_id
    AND a.user_id = auth.uid();

  IF v_q.question_order IS DISTINCT FROM v_answered + 1 THEN
    RAISE EXCEPTION 'Answer the current question in order';
  END IF;

  SELECT k.answer_value
  INTO v_key
  FROM private.battle_answer_keys k
  WHERE k.question_id = p_question_id;

  IF v_key IS NULL THEN
    RAISE EXCEPTION 'Question answer key is unavailable';
  END IF;

  SELECT v.opened_at
  INTO v_opened
  FROM public.battle_question_views v
  WHERE v.room_id = p_room_id
    AND v.question_id = p_question_id
    AND v.user_id = auth.uid();

  IF v_opened IS NULL THEN
    RAISE EXCEPTION 'Open the current question before answering';
  END IF;

  SELECT r.time_limit_seconds
  INTO v_limit
  FROM public.battle_rooms r
  WHERE r.id = p_room_id
    AND r.status = 'in_progress'
    AND now() <= r.started_at + make_interval(secs => r.time_limit_seconds);

  IF v_limit IS NULL THEN
    RAISE EXCEPTION 'Match time has expired';
  END IF;

  v_elapsed := greatest(
    0,
    least(
      v_limit * 1000,
      (extract(epoch FROM (now() - v_opened)) * 1000)::integer
    )
  );
  v_correct := lower(trim(p_answer)) = lower(trim(v_key));
  v_points := CASE
    WHEN v_correct THEN v_q.points + floor(
      50 * greatest(0, 1 - (v_elapsed::numeric / (v_limit * 1000)))
    )::integer
    ELSE 0
  END;

  INSERT INTO public.battle_answers(
    room_id, question_id, user_id, submitted_answer,
    is_correct, points_awarded, elapsed_ms
  )
  VALUES (
    p_room_id, p_question_id, auth.uid(), p_answer,
    v_correct, v_points, v_elapsed
  );

  UPDATE public.battle_room_players
  SET score = score + v_points,
      correct_count = correct_count + CASE WHEN v_correct THEN 1 ELSE 0 END
  WHERE room_id = p_room_id
    AND user_id = auth.uid();

  RETURN QUERY
  SELECT v_correct, v_points, v_elapsed, v_q.explanation_uz;
END;
$function$;
