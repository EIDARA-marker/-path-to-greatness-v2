-- Learner speaking submissions and owner-only writing feedback updates.
create table if not exists public.speaking_submissions(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt_id bigint references public.speaking_prompts(id) on delete set null,
  prompt_title text not null default '',
  response_text text not null,
  submitted_at timestamptz not null default now()
);
alter table public.speaking_submissions enable row level security;
drop policy if exists "Users read own speaking submissions" on public.speaking_submissions;
create policy "Users read own speaking submissions" on public.speaking_submissions
  for select to authenticated using((select auth.uid())=user_id);
drop policy if exists "Users insert own speaking submissions" on public.speaking_submissions;
create policy "Users insert own speaking submissions" on public.speaking_submissions
  for insert to authenticated with check((select auth.uid())=user_id);
grant select,insert on public.speaking_submissions to authenticated;
drop policy if exists "Users update own writing submissions" on public.writing_submissions;
create policy "Users update own writing submissions" on public.writing_submissions
  for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
grant update on public.writing_submissions to authenticated;
create index if not exists speaking_submissions_user_date_idx on public.speaking_submissions(user_id,submitted_at desc);
