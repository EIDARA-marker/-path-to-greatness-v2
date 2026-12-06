create or replace function public.ptg_global_leaderboard(p_limit integer default 50)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'ok', true,
    'rows', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'user_id', ranked.user_id,
          'xp', ranked.xp,
          'level', ranked.level,
          'streak_days', ranked.streak_days,
          'position', ranked.position
        ) order by ranked.position
      ),
      '[]'::jsonb
    )
  )
  from (
    select
      s.user_id,
      s.xp,
      s.level,
      s.streak_days,
      row_number() over (order by s.xp desc, s.user_id) as position
    from public.learner_stats s
    join public.profiles p on p.id = s.user_id
    order by s.xp desc, s.user_id
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) as ranked;
$$;

revoke all on function public.ptg_global_leaderboard(integer) from public, anon;
grant execute on function public.ptg_global_leaderboard(integer) to authenticated;
