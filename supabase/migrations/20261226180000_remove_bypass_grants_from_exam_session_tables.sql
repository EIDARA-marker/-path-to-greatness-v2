-- TRUNCATE and TRIGGER bypass row-level policies; learners only need SELECT on their own session and responses.
revoke insert,update,delete,truncate,references,trigger on table public.exam_mode_sessions from authenticated;
grant select on table public.exam_mode_sessions to authenticated;

revoke insert,update,delete,truncate,references,trigger on table public.exam_responses from authenticated;
grant select on table public.exam_responses to authenticated;
