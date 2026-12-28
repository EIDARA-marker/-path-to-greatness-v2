update public.grammar_topic_answer_keys
set accepted_answers = jsonb_set(accepted_answers, '{9}', to_jsonb('Although'::text), false),
    updated_at = now()
where topic_id = 97
  and topic_title = 'B2: Concession and contrast linkers';
