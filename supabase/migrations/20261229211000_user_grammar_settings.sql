-- Persist each learner's Grammar placement level across devices and sessions.
create table if not exists public.user_grammar_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  placement_level text not null check (placement_level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  updated_at timestamptz not null default now()
);

alter table public.user_grammar_settings enable row level security;
alter table public.user_grammar_settings force row level security;

revoke all on table public.user_grammar_settings from public, anon, authenticated;
grant select, insert, update on table public.user_grammar_settings to authenticated;

drop policy if exists "Learners can read their Grammar settings" on public.user_grammar_settings;
create policy "Learners can read their Grammar settings"
  on public.user_grammar_settings for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Learners can create their Grammar settings" on public.user_grammar_settings;
create policy "Learners can create their Grammar settings"
  on public.user_grammar_settings for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Learners can update their Grammar settings" on public.user_grammar_settings;
create policy "Learners can update their Grammar settings"
  on public.user_grammar_settings for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
