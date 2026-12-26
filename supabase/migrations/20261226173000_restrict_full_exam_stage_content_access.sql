-- Limit exam question and Listening-script reads to the learner's currently active stage.
drop policy if exists exam_questions_learner_read_assigned on public.exam_questions;
create policy exam_questions_learner_read_assigned
on public.exam_questions
for select
to authenticated
using (
  private.is_admin((select auth.uid()))
  or exists (
    select 1
    from public.exam_session_forms f
    join public.exam_mode_sessions s on s.id=f.session_id
    where f.set_id=exam_questions.set_id
      and s.user_id=(select auth.uid())
      and s.status='in_progress'
      and s.current_stage=exam_questions.stage
  )
);

drop policy if exists "Authenticated users can read full exam listening scripts" on public.exam_listening_scripts;
drop policy if exists exam_listening_scripts_learner_read_assigned on public.exam_listening_scripts;
create policy exam_listening_scripts_learner_read_assigned
on public.exam_listening_scripts
for select
to authenticated
using (
  private.is_admin((select auth.uid()))
  or exists (
    select 1
    from public.exam_session_forms f
    join public.exam_mode_sessions s on s.id=f.session_id
    where f.set_id=exam_listening_scripts.set_id
      and s.user_id=(select auth.uid())
      and s.status='in_progress'
      and s.current_stage='listening'
  )
);
