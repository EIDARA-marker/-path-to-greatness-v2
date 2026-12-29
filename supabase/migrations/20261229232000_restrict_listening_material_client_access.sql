-- Listening materials contain private answer keys and transcripts used only by the authenticated practice delivery endpoint.
-- Ordinary authenticated clients must not be able to SELECT the source table directly.
revoke all on table public.listening_materials from public, anon, authenticated;
grant select on table public.listening_materials to service_role;
