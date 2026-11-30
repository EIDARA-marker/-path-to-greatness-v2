-- Port Battle Lab's pairwise multiplayer Elo rating calculation into V2.
-- Existing room/player tables and RPC contract are preserved.
create or replace function public.battle_finish_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.battle_rooms%rowtype;
  p record;
  o record;
  v_top integer;
  v_before integer;
  v_after integer;
  v_delta integer;
  v_player_count integer;
  v_expected numeric;
  v_actual numeric;
  v_delta_sum numeric;
  v_rating_snapshot jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;

  select * into r
  from public.battle_rooms
  where id = p_room_id
  for update;

  if not found or r.host_id <> auth.uid() or r.status <> 'in_progress' then
    raise exception 'Only the host can finish an active match';
  end if;

  if now() < r.started_at + make_interval(secs => r.time_limit_seconds)
     and exists (
       select 1
       from public.battle_room_players rp
       where rp.room_id = p_room_id
         and (select count(*) from public.battle_answers a
              where a.room_id = p_room_id and a.user_id = rp.user_id) < r.question_count
     )
  then
    raise exception 'Match is still active';
  end if;

  select count(*), max(score)
  into v_player_count, v_top
  from public.battle_room_players
  where room_id = p_room_id;

  if v_player_count < 2 then raise exception 'At least two players are required'; end if;

  perform 1
  from public.battle_ratings br
  join public.battle_room_players rp
    on rp.user_id = br.user_id and rp.rating_scope = br.rating_scope
  where rp.room_id = p_room_id
  order by br.user_id
  for update of br;

  select coalesce(jsonb_object_agg(rp.user_id::text, coalesce(br.rating, 1000)), '{}'::jsonb)
  into v_rating_snapshot
  from public.battle_room_players rp
  left join public.battle_ratings br
    on br.user_id = rp.user_id and br.rating_scope = rp.rating_scope
  where rp.room_id = p_room_id;

  -- Each participant is compared with every other participant.
  -- K is divided across opponents so the room's total rating movement
  -- remains comparable as group size changes.
  for p in
    select rp.user_id, rp.rating_scope, rp.score
    from public.battle_room_players rp
    where rp.room_id = p_room_id
    order by rp.user_id
  loop
    v_before := coalesce((v_rating_snapshot ->> p.user_id::text)::integer, 1000);

    v_delta_sum := 0;

    for o in
      select rp.user_id, rp.score,
             coalesce((v_rating_snapshot ->> rp.user_id::text)::integer, 1000) as rating
      from public.battle_room_players rp
      where rp.room_id = p_room_id
        and rp.user_id <> p.user_id
    loop
      v_expected := 1 / (
        1 + power(10::numeric, (o.rating - coalesce(v_before, 1000))::numeric / 400)
      );
      v_actual := case
        when p.score > o.score then 1
        when p.score = o.score then 0.5
        else 0
      end;
      v_delta_sum := v_delta_sum
        + (32::numeric / (v_player_count - 1)) * (v_actual - v_expected);
    end loop;

    v_delta := round(v_delta_sum)::integer;
    v_after := greatest(0, coalesce(v_before, 1000) + v_delta);

    update public.battle_ratings
    set rating = v_after,
        wins = wins + case when p.score = v_top
          and (select count(*) from public.battle_room_players
               where room_id = p_room_id and score = v_top) = 1 then 1 else 0 end,
        losses = losses + case when p.score < v_top then 1 else 0 end,
        draws = draws + case when p.score = v_top
          and (select count(*) from public.battle_room_players
               where room_id = p_room_id and score = v_top) > 1 then 1 else 0 end,
        updated_at = now()
    where user_id = p.user_id
      and rating_scope = p.rating_scope;

    update public.battle_room_players
    set finished_at = now(),
        rating_before = coalesce(v_before, 1000),
        rating_after = v_after
    where room_id = p_room_id and user_id = p.user_id;

    insert into public.battle_rating_history(
      room_id, user_id, rating_scope, rating_before, rating_after, change
    )
    values (
      p_room_id, p.user_id, p.rating_scope,
      coalesce(v_before, 1000), v_after, v_delta
    )
    on conflict (room_id, user_id) do nothing;
  end loop;

  update public.battle_rooms
  set status = 'completed', finished_at = now()
  where id = p_room_id;

  return true;
end;
$$;

revoke all on function public.battle_finish_room(uuid) from public, anon;
grant execute on function public.battle_finish_room(uuid) to authenticated;
