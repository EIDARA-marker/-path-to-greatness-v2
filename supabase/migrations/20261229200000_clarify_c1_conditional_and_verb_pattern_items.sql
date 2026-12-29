-- Clarify three C1 quiz items whose original wording admitted multiple answers.
update public.grammar_topic_answer_keys
set accepted_answers = jsonb_set(accepted_answers, '{5}', to_jsonb('hadn''t been'::text), false),
    updated_at = now()
where topic_id = 106;

update public.grammar_topic_answer_keys
set accepted_answers = jsonb_set(
  jsonb_set(accepted_answers, '{15}', to_jsonb('locking'::text), false),
  '{17}', to_jsonb('to leave'::text), false
),
updated_at = now()
where topic_id = 119;
