
create or replace function public.battle_finish_room(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare r public.battle_rooms%rowtype; p record; v_top integer; v_before integer; v_after integer; v_delta integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into r from public.battle_rooms where id=p_room_id for update;
  if not found or r.host_id<>auth.uid() or r.status<>'in_progress' then raise exception 'Only the host can finish an active match'; end if;
  if now()<r.started_at+make_interval(secs=>r.time_limit_seconds)
     and exists(
       select 1 from public.battle_room_players rp
       where rp.room_id=p_room_id
         and (select count(*) from public.battle_answers a where a.room_id=p_room_id and a.user_id=rp.user_id)<r.question_count
     )
  then raise exception 'Match is still active'; end if;
  select max(score) into v_top from public.battle_room_players where room_id=p_room_id;
  for p in select * from public.battle_room_players where room_id=p_room_id loop
    select rating into v_before from public.battle_ratings where user_id=p.user_id and rating_scope=p.rating_scope;
    v_delta:=case when p.score=v_top and (select count(*) from public.battle_room_players where room_id=p_room_id and score=v_top)=1 then 16
                  when p.score=v_top then 0 else -16 end;
    v_after:=greatest(0,coalesce(v_before,1000)+v_delta);
    update public.battle_ratings set rating=v_after,wins=wins+(case when v_delta=16 then 1 else 0 end),losses=losses+(case when v_delta=-16 then 1 else 0 end),draws=draws+(case when v_delta=0 then 1 else 0 end),updated_at=now()
    where user_id=p.user_id and rating_scope=p.rating_scope;
    update public.battle_room_players set finished_at=now(),rating_before=coalesce(v_before,1000),rating_after=v_after where room_id=p_room_id and user_id=p.user_id;
    insert into public.battle_rating_history(room_id,user_id,rating_scope,rating_before,rating_after,change)
    values(p_room_id,p.user_id,p.rating_scope,coalesce(v_before,1000),v_after,v_delta)
    on conflict(room_id,user_id) do nothing;
  end loop;
  update public.battle_rooms set status='completed',finished_at=now() where id=p_room_id;
  return true;
end;
$$;
revoke all on function public.battle_finish_room(uuid) from public,anon;
grant execute on function public.battle_finish_room(uuid) to authenticated;
;
