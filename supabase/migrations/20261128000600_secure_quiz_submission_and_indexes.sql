-- Server-controlled quiz attempts and answer grading. Learners cannot write correctness or score fields directly.
drop policy if exists "Users create own quiz attempts" on public.quiz_attempts;
drop policy if exists "Users update own quiz attempts" on public.quiz_attempts;
drop policy if exists "Users create own quiz responses" on public.quiz_responses;
revoke insert,update on public.quiz_attempts from authenticated;
revoke insert on public.quiz_responses from authenticated;

create or replace function public.start_quiz_attempt(p_content_type text, p_question_count integer default 0)
returns bigint
language plpgsql
security definer
set search_path=''
as $$
declare new_id bigint;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if p_content_type not in ('vocabulary','grammar','reading','speaking','writing','mixed') then raise exception 'Invalid quiz type'; end if;
 if p_question_count < 0 then raise exception 'Invalid question count'; end if;
 insert into public.quiz_attempts(user_id,content_type,total_questions)
 values(auth.uid(),p_content_type,p_question_count)
 returning id into new_id;
 return new_id;
end;
$$;
revoke all on function public.start_quiz_attempt(text,integer) from public;
grant execute on function public.start_quiz_attempt(text,integer) to authenticated;

create or replace function public.submit_quiz_response(p_attempt_id bigint,p_question_id bigint,p_answer text)
returns table(is_correct boolean,explanation_uz text,points integer)
language plpgsql
security definer
set search_path=''
as $$
declare
 v_user uuid;
 v_status text;
 v_correct boolean;
 v_explanation text;
 v_points integer;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select a.user_id,a.status into v_user,v_status from public.quiz_attempts a where a.id=p_attempt_id;
 if v_user is null or v_user<>auth.uid() then raise exception 'Attempt not found'; end if;
 if v_status<>'in_progress' then raise exception 'Attempt is closed'; end if;
 if exists(select 1 from public.quiz_responses r where r.attempt_id=p_attempt_id and r.question_id=p_question_id) then raise exception 'Already answered'; end if;
 select c.is_correct,c.explanation_uz,c.points into v_correct,v_explanation,v_points
 from private.check_quiz_answer_secure(p_question_id,p_answer) c;
 if v_correct is null then raise exception 'Question not available'; end if;
 insert into public.quiz_responses(attempt_id,question_id,user_id,submitted_answer,is_correct)
 values(p_attempt_id,p_question_id,auth.uid(),p_answer,v_correct);
 update public.quiz_attempts
 set correct_count=correct_count+(case when v_correct then 1 else 0 end),
     score=score+(case when v_correct then v_points else 0 end)
 where id=p_attempt_id;
 return query select v_correct,v_explanation,v_points;
end;
$$;
revoke all on function public.submit_quiz_response(bigint,bigint,text) from public;
grant execute on function public.submit_quiz_response(bigint,bigint,text) to authenticated;

create or replace function public.finish_quiz_attempt(p_attempt_id bigint)
returns table(total_questions integer,correct_count integer,score integer,finished_at timestamptz)
language plpgsql
security definer
set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 update public.quiz_attempts a set status='finished',finished_at=now()
 where a.id=p_attempt_id and a.user_id=auth.uid() and a.status='in_progress';
 if not found then raise exception 'Attempt unavailable or already finished'; end if;
 return query select a.total_questions,a.correct_count,a.score,a.finished_at from public.quiz_attempts a where a.id=p_attempt_id and a.user_id=auth.uid();
end;
$$;
revoke all on function public.finish_quiz_attempt(bigint) from public;
grant execute on function public.finish_quiz_attempt(bigint) to authenticated;

-- FK indexes for likely joins/filtering
create index if not exists quiz_attempts_user_id_idx on public.quiz_attempts(user_id);
create index if not exists quiz_questions_unit_id_idx on public.quiz_questions(unit_id);
create index if not exists quiz_questions_grammar_topic_id_idx on public.quiz_questions(grammar_topic_id);
create index if not exists quiz_questions_reading_material_id_idx on public.quiz_questions(reading_material_id);
create index if not exists quiz_responses_question_id_idx on public.quiz_responses(question_id);
create index if not exists writing_submissions_task_id_idx on public.writing_submissions(task_id);
create index if not exists writing_submissions_user_id_idx on public.writing_submissions(user_id);
