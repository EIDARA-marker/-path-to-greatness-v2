DO $$
DECLARE p record;
DECLARE clauses text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (tablename, policyname) IN (
        ('call_sessions','Call participants read calls'),
        ('call_signals','Call participants read signals'),
        ('call_signals','Call participants send signals'),
        ('message_attachments','Members add attachments'),
        ('message_pins','Group admins pin messages'),
        ('message_pins','Group admins unpin messages'),
        ('message_pins','Members read pinned messages'),
        ('message_reactions','Members read reactions'),
        ('message_reactions','Users manage own reactions_delete'),
        ('message_reactions','Users manage own reactions_insert'),
        ('message_reads','Members read message receipts'),
        ('message_reads','Users mark own messages read'),
        ('messages','Authors edit own messages')
      )
  LOOP
    clauses := '';
    IF p.qual IS NOT NULL THEN
      clauses := clauses || format(' USING (%s)', replace(p.qual, 'auth.uid()', '(select auth.uid())'));
    END IF;
    IF p.with_check IS NOT NULL THEN
      clauses := clauses || format(' WITH CHECK (%s)', replace(p.with_check, 'auth.uid()', '(select auth.uid())'));
    END IF;
    EXECUTE format('ALTER POLICY %I ON %I.%I%s', p.policyname, p.schemaname, p.tablename, clauses);
  END LOOP;
END $$;
