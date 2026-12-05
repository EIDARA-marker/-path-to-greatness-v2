create policy "Users update own writing submissions"
on public.writing_submissions
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
