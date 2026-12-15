-- Isolated, server-delivered question bank for full Exam Mode.
-- Existing practice tables and content are intentionally untouched.
create table if not exists public.exam_question_sets (
  id uuid primary key default gen_random_uuid(),
  track text not null check (track in ('CEFR_MULTILEVEL','IELTS')),
  ielts_module text check (ielts_module is null or ielts_module in ('ACADEMIC','GENERAL_TRAINING')),
  level text not null,
  version integer not null default 1 check (version > 0),
  title text not null,
  status text not null default 'draft' check (status in ('draft','published','retired')),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  constraint exam_set_module_check check (
    (track = 'IELTS' and ielts_module is not null) or
    (track = 'CEFR_MULTILEVEL' and ielts_module is null)
  ),
  unique(track, ielts_module, level, version)
);
create table if not exists public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.exam_question_sets(id) on delete cascade,
  stage text not null check (stage in ('listening','reading','writing','speaking')),
  part_number integer not null check (part_number > 0),
  sequence_number integer not null check (sequence_number > 0),
  question_type text not null,
  prompt text not null,
  stimulus text,
  options jsonb,
  points numeric(6,2) not null default 1 check (points > 0),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  unique(set_id, stage, sequence_number)
);
-- Answer keys live separately and are never exposed by the candidate delivery endpoint.
create table if not exists public.exam_answer_keys (
  question_id uuid primary key references public.exam_questions(id) on delete cascade,
  answer jsonb not null,
  explanation text,
  scoring_rubric jsonb not null default '{}'::jsonb
);
create table if not exists public.exam_session_forms (
  session_id uuid primary key references public.exam_mode_sessions(id) on delete cascade,
  set_id uuid not null references public.exam_question_sets(id),
  assigned_at timestamptz not null default now()
);
create table if not exists public.exam_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.exam_mode_sessions(id) on delete cascade,
  question_id uuid not null references public.exam_questions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  response jsonb not null,
  saved_at timestamptz not null default now(),
  unique(session_id, question_id)
);
create index if not exists exam_questions_set_stage_idx on public.exam_questions(set_id, stage, sequence_number);
create index if not exists exam_responses_user_session_idx on public.exam_responses(user_id, session_id);
alter table public.exam_question_sets enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_answer_keys enable row level security;
alter table public.exam_session_forms enable row level security;
alter table public.exam_responses enable row level security;
-- No client-side policies for question content, sets, answer keys or assignment rows.
drop policy if exists "Users read own exam responses" on public.exam_responses;
create policy "Users read own exam responses" on public.exam_responses
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users insert own exam responses" on public.exam_responses;
create policy "Users insert own exam responses" on public.exam_responses
  for insert to authenticated with check (
    (select auth.uid()) = user_id and exists (
      select 1 from public.exam_mode_sessions s
      where s.id = session_id and s.user_id = (select auth.uid())
    )
  );
drop policy if exists "Users update own exam responses" on public.exam_responses;
create policy "Users update own exam responses" on public.exam_responses
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.exam_mode_sessions s
    where s.id = session_id and s.user_id = (select auth.uid())
  ));
grant select, insert, update on public.exam_responses to authenticated;
revoke all on public.exam_question_sets, public.exam_questions, public.exam_answer_keys, public.exam_session_forms from anon, authenticated;
