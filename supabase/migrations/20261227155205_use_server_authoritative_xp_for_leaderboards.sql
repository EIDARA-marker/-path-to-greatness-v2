CREATE OR REPLACE FUNCTION public.leaderboard(
  p_board text DEFAULT 'activity',
  p_window text DEFAULT 'all'
)
RETURNS TABLE(rank_position bigint,user_id uuid,display_name text,avatar_id text,frame_id text,level integer,score bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  since_at timestamptz;
BEGIN
  since_at := CASE p_window
    WHEN 'week' THEN date_trunc('week', now())
    WHEN 'month' THEN date_trunc('month', now())
    ELSE timestamptz '1970-01-01'
  END;

  IF p_board = 'knowledge' THEN
    RETURN QUERY
    SELECT row_number() OVER (ORDER BY t.score DESC),t.user_id,
      coalesce(nullif(p.display_name,''),p.username,'Learner'),
      p.equipped_avatar_id,p.equipped_frame_id,coalesce(s.level,1),t.score
    FROM (
      SELECT e.user_id,sum(e.amount)::bigint AS score
      FROM public.xp_events e
      WHERE e.created_at >= since_at AND e.amount > 0
        AND e.reason IN ('Lug‘at','Grammatika mashqi','Grammatika darsi','IELTS Listening','IELTS Reading','IELTS Writing','IELTS Speaking')
      GROUP BY e.user_id
    ) t
    LEFT JOIN public.profiles p ON p.id=t.user_id
    LEFT JOIN public.learner_stats s ON s.user_id=t.user_id
    ORDER BY t.score DESC LIMIT 100;

  ELSIF p_board = 'collection' THEN
    RETURN QUERY
    SELECT row_number() OVER (ORDER BY t.score DESC),t.user_id,
      coalesce(nullif(p.display_name,''),p.username,'Learner'),
      p.equipped_avatar_id,p.equipped_frame_id,coalesce(s.level,1),t.score
    FROM (
      SELECT inv.user_id,(count(inv.id)*10+coalesce(max(a.c),0)*50)::bigint AS score
      FROM public.user_inventory inv
      LEFT JOIN (
        SELECT ua.user_id,count(*)::int AS c
        FROM public.user_achievements ua
        WHERE ua.completed_at IS NOT NULL GROUP BY ua.user_id
      ) a ON a.user_id=inv.user_id
      GROUP BY inv.user_id
    ) t
    LEFT JOIN public.profiles p ON p.id=t.user_id
    LEFT JOIN public.learner_stats s ON s.user_id=t.user_id
    ORDER BY t.score DESC LIMIT 100;

  ELSE
    RETURN QUERY
    SELECT row_number() OVER (ORDER BY t.score DESC),t.user_id,
      coalesce(nullif(p.display_name,''),p.username,'Learner'),
      p.equipped_avatar_id,p.equipped_frame_id,coalesce(s.level,1),t.score
    FROM (
      SELECT e.user_id,(sum(e.amount)+coalesce(max(st.streak_days),0)*10)::bigint AS score
      FROM public.xp_events e
      LEFT JOIN public.learner_stats st ON st.user_id=e.user_id
      WHERE e.created_at >= since_at GROUP BY e.user_id
    ) t
    LEFT JOIN public.profiles p ON p.id=t.user_id
    LEFT JOIN public.learner_stats s ON s.user_id=t.user_id
    ORDER BY t.score DESC LIMIT 100;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.ptg_weekly_leaderboard()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_week_start timestamptz := date_trunc('week', now());
  v_rows jsonb;
BEGIN
  WITH activity AS (
    SELECT e.user_id,sum(e.amount)::bigint AS score
    FROM public.xp_events e
    WHERE e.created_at >= v_week_start AND e.amount > 0
    GROUP BY e.user_id
    UNION ALL
    SELECT b.user_id,count(*)*40
    FROM public.battle_room_players b
    WHERE b.finished_at >= v_week_start AND b.finished_at IS NOT NULL
    GROUP BY b.user_id
  ),
  totals AS (
    SELECT user_id,sum(score)::bigint AS week_xp FROM activity GROUP BY user_id
  ),
  ranked AS (
    SELECT t.user_id,t.week_xp,
      row_number() OVER (ORDER BY t.week_xp DESC,t.user_id) AS position,
      coalesce(p.display_name,p.username,'O‘quvchi') AS name,p.avatar_url
    FROM totals t LEFT JOIN public.profiles p ON p.id=t.user_id
    WHERE t.week_xp>0 ORDER BY t.week_xp DESC LIMIT 20
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'user_id',user_id,'name',name,'avatar',avatar_url,'week_xp',week_xp,'position',position
  ) ORDER BY position),'[]'::jsonb) INTO v_rows FROM ranked;

  RETURN jsonb_build_object('ok',true,'week_start',v_week_start,'rows',v_rows);
END;
$function$;
