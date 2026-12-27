DO $$
DECLARE ddl text;
BEGIN
  SELECT pg_get_functiondef('private.guard_practice_submission()'::regprocedure) INTO ddl;
  ddl := replace(ddl,chr(92)||chr(92)||'s+',chr(92)||'s+');
  EXECUTE ddl;
END $$;

DROP POLICY IF EXISTS "Users insert own writing submissions" ON public.writing_submissions;
DROP POLICY IF EXISTS "Users update own writing submissions" ON public.writing_submissions;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.writing_submissions FROM authenticated;
