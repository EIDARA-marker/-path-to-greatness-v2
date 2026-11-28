-- Quiz engine: public question prompts separated from private answer keys
create table if not exists public.quiz_questions (
 id bigint generated always as identity primary key,
 content_type text not null check(content_type in ('vocabulary','grammar','reading','speaking','writing','mixed')),
 cefr_level text check(cefr_level is null or cefr_level in ('A1','A2','B1','B2','C1','C2')),
 unit_id bigint references public.vocab_units(id) on delete set null,
 grammar_topic_id bigint references public.grammar_topics(id) on delete set null,
 prompt text not null,
 choices jsonb not null default '[]'::jsonb,
 question_format text not null default 'multiple_choice' check(question_format in ('multiple_choice','fill_blank','true_false')),
 explanation_uz text not null default '',
 points integer not null default 1 check(points>0),
 published boolean not null default false,
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
create table if not exists private.quiz_answer_keys(
 question_id bigint primary key references public.quiz_questions(id) on delete cascade,
 answer_value text not null
);
alter table public.quiz_questions enable row level security;
alter table private.quiz_answer_keys enable row level security;
create policy "Published quiz questions visible" on public.quiz_questions for select to authenticated using(published or private.is_admin((select auth.uid())));
create policy "Admin add quiz question" on public.quiz_questions for insert to authenticated with check(private.is_admin((select auth.uid())));
create policy "Admin edit quiz question" on public.quiz_questions for update to authenticated using(private.is_admin((select auth.uid()))) with check(private.is_admin((select auth.uid())));
create policy "Admin delete quiz question" on public.quiz_questions for delete to authenticated using(private.is_admin((select auth.uid())));
create policy "Admin answer keys access" on private.quiz_answer_keys for all to authenticated using(private.is_admin((select auth.uid()))) with check(private.is_admin((select auth.uid())));
grant select on public.quiz_questions to authenticated;
grant insert,update,delete on public.quiz_questions to authenticated;
grant usage on schema private to authenticated;
grant select,insert,update,delete on private.quiz_answer_keys to authenticated;

create table if not exists public.quiz_attempts(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 content_type text not null check(content_type in ('vocabulary','grammar','reading','speaking','writing','mixed')),
 started_at timestamptz not null default now(),
 finished_at timestamptz,
 total_questions integer not null default 0,
 correct_count integer not null default 0,
 score integer not null default 0,
 status text not null default 'in_progress' check(status in ('in_progress','finished','abandoned'))
);
create table if not exists public.quiz_responses(
 id bigint generated always as identity primary key,
 attempt_id bigint not null references public.quiz_attempts(id) on delete cascade,
 question_id bigint not null references public.quiz_questions(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade,
 submitted_answer text not null,
 is_correct boolean,
 answered_at timestamptz not null default now(),
 unique(attempt_id,question_id)
);
alter table public.quiz_attempts enable row level security;
alter table public.quiz_responses enable row level security;
create policy "Users read own quiz attempts" on public.quiz_attempts for select to authenticated using((select auth.uid())=user_id);
create policy "Users create own quiz attempts" on public.quiz_attempts for insert to authenticated with check((select auth.uid())=user_id);
create policy "Users update own quiz attempts" on public.quiz_attempts for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Users read own quiz responses" on public.quiz_responses for select to authenticated using((select auth.uid())=user_id);
create policy "Users create own quiz responses" on public.quiz_responses for insert to authenticated with check((select auth.uid())=user_id);
grant select on public.quiz_attempts,public.quiz_responses to authenticated;
grant insert,update on public.quiz_attempts to authenticated;
grant insert on public.quiz_responses to authenticated;
create index if not exists quiz_questions_type_level_idx on public.quiz_questions(content_type,cefr_level,published);
create index if not exists quiz_responses_attempt_idx on public.quiz_responses(attempt_id);
create index if not exists quiz_responses_user_idx on public.quiz_responses(user_id);

-- Public callable helper is SECURITY INVOKER: checks current user and returns correctness, answer stays in private schema.
create or replace function public.check_quiz_answer(p_question_id bigint, p_answer text)
returns table(is_correct boolean, explanation_uz text, points integer)
language sql
stable
security invoker
set search_path=''
as $$
 select lower(trim(k.answer_value))=lower(trim(p_answer)),q.explanation_uz,q.points
 from public.quiz_questions q
 join private.quiz_answer_keys k on k.question_id=q.id
 where q.id=p_question_id and q.published=true;
$$;
revoke all on function public.check_quiz_answer(bigint,text) from public;
grant execute on function public.check_quiz_answer(bigint,text) to authenticated;
