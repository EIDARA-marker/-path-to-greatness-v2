-- Persist AI feedback for Speaking Practice submissions.
alter table public.speaking_submissions
  add column if not exists feedback jsonb;

drop policy if exists "Users update own speaking submissions" on public.speaking_submissions;
create policy "Users update own speaking submissions"
  on public.speaking_submissions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke update on table public.speaking_submissions from anon, public;
grant update on table public.speaking_submissions to authenticated;
