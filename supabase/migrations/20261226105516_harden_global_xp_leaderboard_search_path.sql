create or replace function public.ptg_global_leaderboard(p_limit integer default 50)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select pg_catalog.jsonb_build_object(
    'ok', true,
    'rows', coalesce(
      pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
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
      pg_catalog.row_number() over (order by s.xp desc, s.user_id) as position
    from public.learner_stats s
    join public.profiles p on p.id = s.user_id
    order by s.xp desc, s.user_id
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) as ranked;
$function$;