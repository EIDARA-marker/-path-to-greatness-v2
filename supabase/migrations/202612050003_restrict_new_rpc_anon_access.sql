-- Functions created after the original anon-execute hardening migration
-- inherited PostgreSQL's default PUBLIC EXECUTE grant. The app requires sign-in,
-- so these RPCs are restricted to authenticated callers.
do $migration$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and p.proname = any (array[
        'admin_find_users',
        'admin_grant_user',
        'battle_ai_recent_prompts',
        'battle_attach_ai_questions',
        'battle_create_room',
        'battle_peek_question',
        'ptg_advent_status',
        'ptg_apply_referral',
        'ptg_buy_streak_freeze',
        'ptg_claim_advent',
        'ptg_claim_daily',
        'ptg_daily_status',
        'ptg_grant',
        'ptg_place_leaderboard',
        'ptg_referral_code',
        'ptg_referral_summary',
        'ptg_streak_status',
        'ptg_touch_streak',
        'ptg_weekly_leaderboard',
        'quest_pass_claim_reward'
      ])
      and has_function_privilege('anon', p.oid, 'EXECUTE')
  loop
    execute format('revoke all on function %s from public, anon', fn.signature);
    execute format('grant execute on function %s to authenticated', fn.signature);
  end loop;
end;
$migration$;