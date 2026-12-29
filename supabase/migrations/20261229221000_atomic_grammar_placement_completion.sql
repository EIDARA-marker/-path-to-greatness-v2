-- Atomically finalize one placement session and persist its server-calculated level.
create or replace function public.complete_grammar_placement_test(
  p_session_id uuid,
  p_user_id uuid,
  p_result_level text,
  p_level_scores jsonb
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  session_row public.grammar_placement_test_sessions%rowtype;
begin
  if p_user_id is null or p_session_id is null or p_result_level not in ('A1','A2','B1','B2','C1','C2') then
    raise exception 'Invalid placement test completion request.';
  end if;

  select * into session_row
    from public.grammar_placement_test_sessions
   where id = p_session_id and user_id = p_user_id
   for update;

  if not found or session_row.submitted_at is not null or session_row.expires_at <= now() then
    return false;
  end if;

  insert into public.user_grammar_settings (user_id, placement_level, updated_at)
  values (p_user_id, p_result_level, now())
  on conflict (user_id) do update
    set placement_level = excluded.placement_level,
        updated_at = excluded.updated_at;

  update public.grammar_placement_test_sessions
     set submitted_at = now(),
         result_level = p_result_level,
         level_scores = p_level_scores
   where id = p_session_id;

  return true;
end;
$$;

revoke all on function public.complete_grammar_placement_test(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.complete_grammar_placement_test(uuid, uuid, text, jsonb) to service_role;
