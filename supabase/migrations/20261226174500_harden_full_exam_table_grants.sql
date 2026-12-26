-- FullExam requires an authenticated learner. Remove inherited anonymous access and unused direct write grants.
revoke all on table public.exam_mode_sessions from anon;
revoke all on table public.exam_responses from anon;
revoke all on table public.exam_listening_scripts from anon;

revoke insert,update,delete,truncate,references,trigger on table public.exam_listening_scripts from authenticated;
grant select on table public.exam_listening_scripts to authenticated;
