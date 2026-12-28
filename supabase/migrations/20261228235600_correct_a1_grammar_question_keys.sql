update public.grammar_topic_answer_keys
set accepted_answers = jsonb_set(accepted_answers, '{7}', to_jsonb('speaks'::text), false), updated_at = now()
where topic_id = 12 and topic_title = 'A1: Present simple affirmative';

update public.grammar_topic_answer_keys
set accepted_answers = jsonb_set(accepted_answers, '{7}', to_jsonb('Is your sister at home?'::text), false), updated_at = now()
where topic_id = 16 and topic_title = 'A1: Yes/no questions';
