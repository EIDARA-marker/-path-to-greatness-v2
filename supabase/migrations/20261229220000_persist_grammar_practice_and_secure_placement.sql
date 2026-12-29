-- Persist resumable AI-generated Grammar practice and private placement-test sessions.
create table if not exists public.grammar_practice_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_source_id integer not null check (topic_source_id > 0),
  question text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  selected_answer text,
  ai_explanation text not null default '',
  ai_context text not null default '',
  followup_question text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_source_id)
);
alter table public.grammar_practice_sessions enable row level security;
alter table public.grammar_practice_sessions force row level security;
revoke all on table public.grammar_practice_sessions from public, anon;
grant select, insert, update, delete on table public.grammar_practice_sessions to authenticated;
drop policy if exists "Learners manage their own Grammar practice sessions" on public.grammar_practice_sessions;
create policy "Learners manage their own Grammar practice sessions"
  on public.grammar_practice_sessions for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Placement can be read by the learner, but only the trusted Edge Function may write it.
revoke insert, update, delete on table public.user_grammar_settings from authenticated;
grant select on table public.user_grammar_settings to authenticated;

create table if not exists public.grammar_placement_test_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) = 18),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  result_level text check (result_level is null or result_level in ('A1','A2','B1','B2','C1','C2')),
  level_scores jsonb,
  created_at timestamptz not null default now()
);
alter table public.grammar_placement_test_sessions enable row level security;
alter table public.grammar_placement_test_sessions force row level security;
revoke all on table public.grammar_placement_test_sessions from public, anon, authenticated;
grant all on table public.grammar_placement_test_sessions to service_role;
