
create or replace function private.mark_battle_player_finished()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  update public.battle_room_players p
  set finished_at=coalesce(p.finished_at,now())
  where p.room_id=new.room_id and p.user_id=new.user_id
    and (select count(*) from public.battle_answers a where a.room_id=new.room_id and a.user_id=new.user_id)
      >= (select r.question_count from public.battle_rooms r where r.id=new.room_id);
  return new;
end;
$$;
revoke all on function private.mark_battle_player_finished() from public,anon,authenticated;
drop trigger if exists battle_mark_player_finished on public.battle_answers;
create trigger battle_mark_player_finished
after insert on public.battle_answers
for each row execute function private.mark_battle_player_finished();
;
