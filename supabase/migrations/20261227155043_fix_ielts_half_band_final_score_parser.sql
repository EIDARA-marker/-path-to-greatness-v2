DO $$
DECLARE
  ddl text;
BEGIN
  SELECT pg_get_functiondef('public.finish_full_exam(uuid)'::regprocedure)
  INTO ddl;

  ddl := replace(ddl, chr(92) || chr(92) || '.', chr(92) || '.');

  EXECUTE ddl;
END $$;
