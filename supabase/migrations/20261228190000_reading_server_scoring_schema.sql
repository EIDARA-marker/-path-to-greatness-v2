-- Reading score integrity: answer keys are server-only and attempt writes are server-owned.
INSERT INTO private.reading_task_catalog (task_id, active)
VALUES
  ('mock5', true),
  ('mock6', true),
  ('mock7', true),
  ('mock8', true),
  ('mock9', true),
  ('mock10', true),
  ('cefr-database-v1', true),
  ('ielts-academic-v1', true),
  ('ielts-general-v1', true),
  ('ielts-academic-v50', true)
ON CONFLICT (task_id) DO UPDATE SET active = EXCLUDED.active;

CREATE TABLE IF NOT EXISTS public.reading_answer_keys (
  task_id text NOT NULL REFERENCES private.reading_task_catalog(task_id) ON DELETE CASCADE,
  part_number integer NOT NULL CHECK (part_number > 0),
  question_number integer NOT NULL CHECK (question_number > 0),
  accepted_answers text[] NOT NULL CHECK (cardinality(accepted_answers) > 0),
  PRIMARY KEY (task_id, question_number)
);

ALTER TABLE public.reading_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_answer_keys FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.reading_answer_keys FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.reading_answer_keys TO service_role;

DROP POLICY IF EXISTS "Users save own reading attempts" ON public.reading_attempts;
DROP POLICY IF EXISTS "Users update own reading attempts" ON public.reading_attempts;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.reading_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.reading_attempts TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.reading_attempts_id_seq TO service_role;

COMMENT ON TABLE public.reading_answer_keys IS
  'Server-only answer keys for Reading full mock tests. No anon/authenticated grants or RLS policies.';
COMMENT ON TABLE public.reading_attempts IS
  'Reading attempt results. Authenticated users can read their own rows; writes are server-owned.';
