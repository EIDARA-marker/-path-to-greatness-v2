-- Published Reading materials include answer keys inside the questions JSON.
-- Keep them available to trusted admins and server functions only.
revoke select on table public.reading_materials from public, anon, authenticated;
grant select on table public.reading_materials to authenticated, service_role;

drop policy if exists "Published or admin reading visible" on public.reading_materials;
drop policy if exists "Admin read reading materials" on public.reading_materials;
create policy "Admin read reading materials"
  on public.reading_materials for select to authenticated
  using (private.is_admin((select auth.uid())));
