create or replace function public.battle_ai_recent_prompts(p_mode text, p_limit integer default 40)
returns text[]
language sql
security definer
set search_path = ''
as $function$
  select coalesce(
    array_agg(s.prompt order by s.last_used_at desc),
    array[]::text[]
  )
  from (
    select q.prompt, q.last_used_at
    from public.ai_battle_questions q
    where q.mode = p_mode
    order by q.last_used_at desc
    limit greatest(1, least(coalesce(p_limit, 40), 100))
  ) s;
$function$;