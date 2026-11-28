
revoke all on function public.battle_create_room(text,text,bigint[],bigint[],integer,integer,integer) from public,anon;
revoke all on function public.battle_join_room(text) from public,anon;
revoke all on function public.battle_set_ready(uuid,boolean) from public,anon;
revoke all on function public.battle_start_room(uuid) from public,anon;
revoke all on function public.battle_get_question(uuid,integer) from public,anon;
revoke all on function public.battle_submit_answer(uuid,bigint,text) from public,anon;
revoke all on function public.battle_finish_room(uuid) from public,anon;
grant execute on function public.battle_create_room(text,text,bigint[],bigint[],integer,integer,integer) to authenticated;
grant execute on function public.battle_join_room(text) to authenticated;
grant execute on function public.battle_set_ready(uuid,boolean) to authenticated;
grant execute on function public.battle_start_room(uuid) to authenticated;
grant execute on function public.battle_get_question(uuid,integer) to authenticated;
grant execute on function public.battle_submit_answer(uuid,bigint,text) to authenticated;
grant execute on function public.battle_finish_room(uuid) to authenticated;

revoke all on function private.battle_tier(uuid) from public,anon,authenticated;
revoke all on function private.is_battle_member(uuid,uuid) from public,anon;
grant execute on function private.is_battle_member(uuid,uuid) to authenticated;

create policy "Battle question views visible to owner" on public.battle_question_views
for select to authenticated using(user_id=(select auth.uid()));
;
