DO $$
DECLARE ddl text;
BEGIN
  SELECT pg_get_functiondef('public.finish_full_exam(uuid)'::regprocedure) INTO ddl;
  ddl := replace(
    ddl,
    'pg_catalog.gen_random_uuid()::text,''-'',''''),1,12)))',
    'pg_catalog.gen_random_uuid()::text,''-'',''''),1,32)))'
  );
  IF position('pg_catalog.gen_random_uuid()::text' in ddl)=0
     OR position('),1,32)))' in ddl)=0 THEN
    RAISE EXCEPTION 'CERTIFICATE_CODE_PATTERN_NOT_FOUND';
  END IF;
  EXECUTE ddl;
END $$;
