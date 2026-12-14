-- Verified answer keys for the 525 legacy questions (IDs 1–525).
-- Answer indices were checked against each question, its choices and the Uzbek explanation.
-- Question 123 has two grammatically correct options; both are accepted.
with answer_indices as (
  select ordinality::bigint as question_id, answer_index
  from unnest(array[1,2,1,2,2,0,1,2,1,3,2,1,2,3,1,2,0,1,1,0,2,1,2,0,1,1,0,1,1,1,2,2,1,2,2,1,1,2,1,1,2,3,2,3,2,1,1,0,0,1,1,2,1,1,2,1,2,1,1,1,2,1,0,2,1,2,1,1,2,0,1,2,1,1,1,1,2,0,2,1,1,1,1,1,2,1,2,1,2,3,1,1,1,0,1,1,0,2,0,1,0,0,0,0,0,0,1,2,2,2,2,1,2,1,1,0,1,1,1,0,1,1,1,1,1,1,1,1,1,0,2,2,1,2,1,0,1,1,2,1,1,1,1,2,1,2,2,1,1,1,0,2,2,1,2,1,1,0,1,1,1,1,0,1,2,0,2,1,0,2,1,1,0,0,1,0,0,0,0,1,1,1,2,1,0,2,1,1,1,1,0,1,1,0,1,2,2,1,1,1,0,1,1,2,1,0,1,1,1,0,2,1,1,2,0,1,2,1,1,0,0,1,2,0,1,2,1,0,1,0,1,1,1,2,1,1,1,1,1,1,1,1,2,1,2,1,1,1,1,1,2,0,0,1,0,2,1,1,1,1,1,0,0,1,1,2,1,1,0,1,2,2,1,1,2,1,1,0,1,0,2,1,1,1,2,1,1,0,2,1,1,1,1,2,1,1,2,1,0,1,1,1,0,1,2,1,1,1,0,1,1,2,1,0,2,2,1,1,0,2,1,1,1,0,2,1,2,1,2,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,2,1,2,1,1,0,1,1,1,1,2,0,3,1,1,1,2,3,2,0,0,1,0,1,2,0,1,1,1,0,1,1,0,2,0,1,1,1,1,1,0,1,1,0,0,1,1,1,1,1,1,0,1,0,2,1,0,2,1,1,1,1,0,1,2,2,1,0,1,0,0,0,0,1,1,1,1,1,2,0,0,1,1,1,1,0,0,1,1,1,2,0,1,2,1,2,3,2,1,1,1,1,2,1,1,1,0,1,1,0,0,1,2,1,1,0,1,1,1,1,0,1,1,1,0,1,0,0,0,0,0,3,1,0,1,1,0,1,1,0,1,2,1,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,1,2,0]::integer[]) with ordinality as x(answer_index,ordinality)
  union all
  select 510 + ordinality::bigint as question_id, answer_index
  from unnest(array[1,1,1,0,1,1,1,1,1,1,0,1,1,1,0]::integer[]) with ordinality as x(answer_index,ordinality)
), prepared as (
  select q.id,
    case when q.id=123 then jsonb_build_array(q.choices->>1,q.choices->>2)
         else jsonb_build_array(q.choices->>k.answer_index) end as accepted_answers,
    case when q.id=123 then 'Both “many people” and “a lot of people” are grammatically correct, so both options are accepted.'
         else coalesce(nullif(q.explanation_uz,''),'Javob savol va variantlar asosida tekshirildi.') end as explanation_uz
  from public.quiz_questions q
  join answer_indices k on k.question_id=q.id
  where q.id between 1 and 525
    and jsonb_array_length(q.choices)>k.answer_index
)
insert into public.quiz_answer_keys(question_id,accepted_answers,explanation_uz)
select id,accepted_answers,explanation_uz from prepared
on conflict(question_id) do nothing;
