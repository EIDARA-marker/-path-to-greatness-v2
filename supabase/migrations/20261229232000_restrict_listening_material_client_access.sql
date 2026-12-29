-- Listening materials contain private answer keys and transcripts used only by the authenticated practice delivery endpoint.
revoke select on table public.listening_materials from public, anon, authenticated;
grant select on table public.listening_materials to service_role;
