-- Keep the C2 hypothetical question's answer key aligned with its revised wording.
update public.grammar_topic_answer_keys
set accepted_answers = jsonb_set(accepted_answers, '{8}', to_jsonb('would'::text), false),
    updated_at = now()
where topic_id = 132;
