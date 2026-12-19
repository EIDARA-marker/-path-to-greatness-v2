-- Writing Practice responses and AI feedback are private learner records.
revoke all on table public.writing_practice_submissions from anon, public;
grant select,insert,update on table public.writing_practice_submissions to authenticated;
revoke all on sequence public.writing_practice_submissions_id_seq from anon, public;
grant usage,select on sequence public.writing_practice_submissions_id_seq to authenticated;
