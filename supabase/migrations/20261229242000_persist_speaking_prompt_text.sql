-- Preserve the exact Speaking prompt so an ungraded submission can be retried after reload.
alter table public.speaking_submissions
  add column if not exists prompt_text text not null default '';
