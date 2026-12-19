-- Restrict SECURITY DEFINER RPCs that are not intended for anonymous callers.
-- Public read endpoints remain explicitly available to anon; user/admin actions
-- remain authenticated and keep their own in-function ownership/role checks.

-- Internal trigger/helper functions are not callable as REST RPCs.
revoke all on function public._tournament_all_sections_done(uuid) from public,anon,authenticated;
revoke all on function public.assign_initial_player_number() from public,anon,authenticated;
revoke all on function public.charge_nickname_change() from public,anon,authenticated;
revoke all on function public.register_initial_player_number() from public,anon,authenticated;

-- Authenticated user/admin RPCs.
revoke all on function public.champion_grant(uuid) from public,anon;
grant execute on function public.champion_grant(uuid) to authenticated;

revoke all on function public.has_role(uuid,text) from public,anon;
grant execute on function public.has_role(uuid,text) to authenticated;

revoke all on function public.is_admin(uuid) from public,anon;
grant execute on function public.is_admin(uuid) to authenticated;

revoke all on function public.mission_claim(bigint) from public,anon;
grant execute on function public.mission_claim(bigint) to authenticated;

revoke all on function public.missions_board() from public,anon;
grant execute on function public.missions_board() to authenticated;

revoke all on function public.my_champion_status() from public,anon;
grant execute on function public.my_champion_status() to authenticated;

revoke all on function public.player_levels(uuid[]) from public,anon;
grant execute on function public.player_levels(uuid[]) to authenticated;

revoke all on function public.quest_claim(text) from public,anon;
grant execute on function public.quest_claim(text) to authenticated;

revoke all on function public.shop_buy_chest(text) from public,anon;
grant execute on function public.shop_buy_chest(text) to authenticated;

revoke all on function public.shop_open_chest(bigint) from public,anon;
grant execute on function public.shop_open_chest(bigint) to authenticated;

revoke all on function public.shop_unequip_item(text) from public,anon;
grant execute on function public.shop_unequip_item(text) to authenticated;

revoke all on function public.tournament_answer(uuid,bigint,text) from public,anon;
grant execute on function public.tournament_answer(uuid,bigint,text) to authenticated;

revoke all on function public.tournament_detail(uuid) from public,anon;
grant execute on function public.tournament_detail(uuid) to authenticated;

revoke all on function public.tournament_enter(uuid) from public,anon;
grant execute on function public.tournament_enter(uuid) to authenticated;

revoke all on function public.tournament_match_state(uuid) from public,anon;
grant execute on function public.tournament_match_state(uuid) to authenticated;

revoke all on function public.tournament_section_advance(uuid,text) from public,anon;
grant execute on function public.tournament_section_advance(uuid,text) to authenticated;

revoke all on function public.tournaments_list() from public,anon;
grant execute on function public.tournaments_list() to authenticated;

revoke all on function public.xp_award(bigint,text) from public,anon;
grant execute on function public.xp_award(bigint,text) to authenticated;

-- Explicitly public, read-only endpoints.
revoke all on function public.current_season() from public;
grant execute on function public.current_season() to anon,authenticated;

revoke all on function public.leaderboard(text,text) from public;
grant execute on function public.leaderboard(text,text) to anon,authenticated;

revoke all on function public.season_board() from public;
grant execute on function public.season_board() to anon,authenticated;

revoke all on function public.verify_exam_certificate(text) from public;
grant execute on function public.verify_exam_certificate(text) to anon,authenticated;
