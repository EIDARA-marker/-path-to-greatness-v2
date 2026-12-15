-- Persistent Exam Mode sessions. This table stores session metadata only; it does not seed or modify exam question banks.
create table if not exists public.exam_mode_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  track text not null check (track in ('CEFR_MULTILEVEL','IELTS')),
  ielts_module text check (ielts_module is null or ielts_module in ('ACADEMIC','GENERAL_TRAINING')),
  status text not null default 'draft' check (status in ('draft','awaiting_bank','in_progress','awaiting_speaking','completed','cancelled')),
  current_stage text not null default 'listening' check (current_stage in ('listening','reading','writing','speaking')),
  speaking_scheduled_at timestamptz,
  stage_progress jsonb not null default '{}'::jsonb check (jsonb_typeof(stage_progress) = 'object'),
  final_result jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exam_mode_ielts_module_check check (
    (track = 'IELTS' and ielts_module is not null) or
    (track = 'CEFR_MULTILEVEL' and ielts_module is null)
  )
);
create index if not exists exam_mode_sessions_user_status_idx
  on public.exam_mode_sessions(user_id, status, updated_at desc);
alter table public.exam_mode_sessions enable row level security;
drop policy if exists "Users read own exam mode sessions" on public.exam_mode_sessions;
create policy "Users read own exam mode sessions"
  on public.exam_mode_sessions for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Users create own exam mode sessions" on public.exam_mode_sessions;
create policy "Users create own exam mode sessions"
  on public.exam_mode_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users update own exam mode sessions" on public.exam_mode_sessions;
create policy "Users update own exam mode sessions"
  on public.exam_mode_sessions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update on public.exam_mode_sessions to authenticated;
