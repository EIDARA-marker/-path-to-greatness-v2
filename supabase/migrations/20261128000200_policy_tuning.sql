-- Tune policies and add foreign-key index
drop policy if exists "Admins manage vocab units" on public.vocab_units;
drop policy if exists "Published vocab units readable" on public.vocab_units;
create policy "Published or admin vocab units readable"
on public.vocab_units for select to anon, authenticated using (is_published or private.is_admin((select auth.uid())));
create policy "Admin insert vocab units" on public.vocab_units for insert to authenticated with check (private.is_admin((select auth.uid())));
create policy "Admin update vocab units" on public.vocab_units for update to authenticated using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));
create policy "Admin delete vocab units" on public.vocab_units for delete to authenticated using (private.is_admin((select auth.uid())));

drop policy if exists "Admins manage vocabulary words" on public.vocab_words;
drop policy if exists "Published words readable" on public.vocab_words;
create policy "Published or admin words readable"
on public.vocab_words for select to anon, authenticated using (
  exists (select 1 from public.vocab_units u where u.id = unit_id and (u.is_published or private.is_admin((select auth.uid()))))
);
create policy "Admin insert vocab words" on public.vocab_words for insert to authenticated with check (private.is_admin((select auth.uid())));
create policy "Admin update vocab words" on public.vocab_words for update to authenticated using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));
create policy "Admin delete vocab words" on public.vocab_words for delete to authenticated using (private.is_admin((select auth.uid())));

drop policy if exists "Admins manage grammar" on public.grammar_topics;
drop policy if exists "Published grammar readable" on public.grammar_topics;
create policy "Published or admin grammar readable"
on public.grammar_topics for select to anon, authenticated using (is_published or private.is_admin((select auth.uid())));
create policy "Admin insert grammar" on public.grammar_topics for insert to authenticated with check (private.is_admin((select auth.uid())));
create policy "Admin update grammar" on public.grammar_topics for update to authenticated using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));
create policy "Admin delete grammar" on public.grammar_topics for delete to authenticated using (private.is_admin((select auth.uid())));

drop policy if exists "Admins manage missions" on public.missions;
drop policy if exists "Active missions readable" on public.missions;
create policy "Active or admin missions readable"
on public.missions for select to authenticated using (is_active or private.is_admin((select auth.uid())));
create policy "Admin insert missions" on public.missions for insert to authenticated with check (private.is_admin((select auth.uid())));
create policy "Admin update missions" on public.missions for update to authenticated using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));
create policy "Admin delete missions" on public.missions for delete to authenticated using (private.is_admin((select auth.uid())));

create index if not exists user_missions_mission_id_idx on public.user_missions(mission_id);
revoke execute on function public.rls_auto_enable() from anon, authenticated;
