-- Correct answer checking: private SECURITY DEFINER helper reads private answer keys,
-- but is callable only by signed-in users; the exposed public wrapper is SECURITY INVOKER.
create or replace function private.check_quiz_answer_secure(p_question_id bigint, p_answer text)
returns table(is_correct boolean, explanation_uz text, points integer)
language sql
stable
security definer
set search_path=''
as $$
 select lower(trim(k.answer_value))=lower(trim(p_answer)),q.explanation_uz,q.points
 from public.quiz_questions q
 join private.quiz_answer_keys k on k.question_id=q.id
 where q.id=p_question_id and q.published=true and auth.uid() is not null;
$$;
revoke all on function private.check_quiz_answer_secure(bigint,text) from public;
grant execute on function private.check_quiz_answer_secure(bigint,text) to authenticated;

create or replace function public.check_quiz_answer(p_question_id bigint, p_answer text)
returns table(is_correct boolean, explanation_uz text, points integer)
language sql
stable
security invoker
set search_path=''
as $$
 select * from private.check_quiz_answer_secure(p_question_id,p_answer);
$$;
revoke all on function public.check_quiz_answer(bigint,text) from public;
grant execute on function public.check_quiz_answer(bigint,text) to authenticated;
