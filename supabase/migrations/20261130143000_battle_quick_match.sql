-- Battle Lab-style quick 1v1 matchmaking, reusing V2's battle room schema.
alter table public.battle_rooms
  add column if not exists is_quick boolean not null default false,
  add column if not exists quick_seen_at timestamptz;

create index if not exists battle_quick_queue_idx
  on public.battle_rooms(mode, question_count, time_limit_seconds, created_at)
  where is_quick and status = 'waiting';

create or replace function public.battle_quick_match(
  p_mode text,
  p_unit_ids bigint[],
  p_topic_ids bigint[],
  p_question_count integer,
  p_time_limit_seconds integer
)
returns table(room_id uuid, matched boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.battle_rooms%rowtype;
  v_code text;
  v_tier text;
  v_match_found boolean := false;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if p_mode not in ('vocabulary','grammar','mixed')
     or p_question_count not between 5 and 30
     or p_time_limit_seconds not between 60 and 3600 then
    raise exception 'Invalid quick match settings';
  end if;
  if p_mode in ('vocabulary','mixed') and coalesce(cardinality(p_unit_ids),0)=0 then
    raise exception 'Select at least one vocabulary unit';
  end if;
  if p_mode in ('grammar','mixed') and coalesce(cardinality(p_topic_ids),0)=0 then
    raise exception 'Select at least one grammar topic';
  end if;
  if p_mode in ('vocabulary','mixed') and exists(
    select 1 from unnest(p_unit_ids) x(id)
    left join public.vocab_units u on u.id=x.id
    where u.id is null or not u.is_published
  ) then raise exception 'Invalid vocabulary unit selection'; end if;
  if p_mode in ('grammar','mixed') and exists(
    select 1 from unnest(p_topic_ids) x(id)
    left join public.grammar_topics g on g.id=x.id
    where g.id is null or not g.is_published
  ) then raise exception 'Invalid grammar topic selection'; end if;

  perform pg_advisory_xact_lock(hashtext('path_to_greatness_battle_quick_match'));

  -- Expire abandoned queue entries before looking for an opponent.
  update public.battle_rooms
  set status='cancelled', finished_at=now()
  where is_quick and status='waiting'
    and quick_seen_at < now() - interval '60 seconds';

  -- A player may refresh/retry without creating several queue entries.
  select * into v_room
  from public.battle_rooms r
  where r.is_quick and r.status='waiting' and r.host_id=v_uid
    and r.mode=p_mode
    and r.selected_unit_ids=coalesce(p_unit_ids,'{}'::bigint[])
    and r.selected_topic_ids=coalesce(p_topic_ids,'{}'::bigint[])
    and r.question_count=p_question_count
    and r.time_limit_seconds=p_time_limit_seconds
    and r.quick_seen_at > now() - interval '60 seconds'
  order by r.created_at desc
  limit 1
  for update;

  if found then
    update public.battle_rooms set quick_seen_at=now() where id=v_room.id;
    return query select v_room.id, false;
    return;
  end if;

  -- Find an opponent with exactly the same battle configuration.
  select r.* into v_room
  from public.battle_rooms r
  where r.is_quick and r.status='waiting' and r.host_id<>v_uid
    and r.mode=p_mode
    and r.selected_unit_ids=coalesce(p_unit_ids,'{}'::bigint[])
    and r.selected_topic_ids=coalesce(p_topic_ids,'{}'::bigint[])
    and r.question_count=p_question_count
    and r.time_limit_seconds=p_time_limit_seconds
    and r.quick_seen_at > now() - interval '60 seconds'
    and (select count(*) from public.battle_room_players rp where rp.room_id=r.id)=1
  order by r.created_at
  limit 1
  for update;
  v_match_found := found;

  v_tier := private.battle_tier(v_uid);
  insert into public.battle_ratings(user_id,rating_scope)
  values(v_uid,v_tier) on conflict do nothing;

  if v_match_found then
    insert into public.battle_room_players(room_id,user_id,rating_scope,ready)
    values(v_room.id,v_uid,v_tier,true);
    update public.battle_rooms set quick_seen_at=now() where id=v_room.id;
    return query select v_room.id, true;
    return;
  end if;

  loop
    v_code := lpad(floor(random()*1000000)::integer::text,6,'0');
    exit when not exists(select 1 from public.battle_rooms r where r.room_code=v_code);
  end loop;

  insert into public.battle_rooms(
    room_code,host_id,visibility,mode,selected_unit_ids,selected_topic_ids,
    question_count,time_limit_seconds,max_players,is_quick,quick_seen_at
  )
  values(
    v_code,v_uid,'private',p_mode,coalesce(p_unit_ids,'{}'::bigint[]),
    coalesce(p_topic_ids,'{}'::bigint[]),p_question_count,
    p_time_limit_seconds,2,true,now()
  )
  returning * into v_room;

  insert into public.battle_room_players(room_id,user_id,rating_scope,ready)
  values(v_room.id,v_uid,v_tier,true);

  return query select v_room.id, false;
end;
$$;

revoke all on function public.battle_quick_match(text,bigint[],bigint[],integer,integer) from public,anon;
grant execute on function public.battle_quick_match(text,bigint[],bigint[],integer,integer) to authenticated;
