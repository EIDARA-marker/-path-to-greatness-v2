-- Keep the standalone Speaking submission schema reproducible from migrations.
alter table public.speaking_submissions
  add column if not exists feedback jsonb,
  add column if not exists audio_path text,
  add column if not exists audio_mime_type text,
  add column if not exists audio_duration_ms integer;

alter table public.speaking_submissions enable row level security;

drop policy if exists "speaking_submissions_update_own_or_admin" on public.speaking_submissions;
create policy "speaking_submissions_update_own_or_admin"
  on public.speaking_submissions
  for update to authenticated
  using (user_id = (select auth.uid()) or private.is_admin((select auth.uid())))
  with check (user_id = (select auth.uid()) or private.is_admin((select auth.uid())));

-- The learner only needs to persist AI feedback after creating a submission.
-- Do not grant permission to rewrite the submitted response or replace its audio.
revoke update on table public.speaking_submissions from anon, authenticated;
grant update (feedback) on table public.speaking_submissions to authenticated;
grant select, insert on table public.speaking_submissions to authenticated;
revoke all on table public.speaking_submissions from anon;
