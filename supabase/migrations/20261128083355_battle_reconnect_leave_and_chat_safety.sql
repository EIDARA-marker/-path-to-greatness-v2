
create or replace function public.battle_join_room(p_room_code text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_room public.battle_rooms%rowtype; v_tier text;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  select * into v_room from public.battle_rooms where room_code=trim(p_room_code) for update;
  if not found then raise exception 'Room not found'; end if;
  if exists(select 1 from public.battle_room_players rp where rp.room_id=v_room.id and rp.user_id=v_uid) then
    return v_room.id;
  end if;
  if v_room.status<>'waiting' then raise exception 'Room has already started'; end if;
  if (select count(*) from public.battle_room_players rp where rp.room_id=v_room.id)>=v_room.max_players then raise exception 'Room is full'; end if;
  v_tier:=private.battle_tier(v_uid);
  insert into public.battle_ratings(user_id,rating_scope) values(v_uid,v_tier) on conflict do nothing;
  insert into public.battle_room_players(room_id,user_id,rating_scope) values(v_room.id,v_uid,v_tier);
  return v_room.id;
end;
$$;
revoke all on function public.battle_join_room(text) from public,anon;
grant execute on function public.battle_join_room(text) to authenticated;

create or replace function public.battle_leave_room(p_room_id uuid)
returns text language plpgsql security definer set search_path=''
as $$
declare r public.battle_rooms%rowtype; v_uid uuid:=auth.uid();
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  select * into r from public.battle_rooms where id=p_room_id for update;
  if not found or not exists(select 1 from public.battle_room_players rp where rp.room_id=p_room_id and rp.user_id=v_uid) then
    raise exception 'Room or membership not found';
  end if;
  if r.status='waiting' and r.host_id=v_uid then
    update public.battle_rooms set status='cancelled',finished_at=now() where id=p_room_id;
    return 'cancelled';
  elsif r.status='waiting' then
    delete from public.battle_room_players where room_id=p_room_id and user_id=v_uid;
    return 'left';
  elsif r.status='in_progress' and r.host_id=v_uid then
    raise exception 'Host cannot leave an active match';
  elsif r.status='in_progress' then
    update public.battle_room_players set finished_at=coalesce(finished_at,now()) where room_id=p_room_id and user_id=v_uid;
    return 'left_active_match';
  end if;
  return r.status;
end;
$$;
revoke all on function public.battle_leave_room(uuid) from public,anon;
grant execute on function public.battle_leave_room(uuid) to authenticated;

create or replace function public.battle_submit_answer(p_room_id uuid,p_question_id bigint,p_answer text)
returns table(is_correct boolean,points_awarded integer,elapsed_ms integer,explanation_uz text)
language plpgsql security definer set search_path=''
as $$
declare v_q public.battle_room_questions%rowtype; v_key text; v_opened timestamptz; v_elapsed integer; v_limit integer; v_correct boolean; v_points integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_answer is null or char_length(trim(p_answer)) not between 1 and 300 then raise exception 'Invalid answer'; end if;
  if not exists(select 1 from public.battle_room_players rp where rp.room_id=p_room_id and rp.user_id=auth.uid()) then raise exception 'Not a room member'; end if;
  select q.* into v_q from public.battle_room_questions q where q.id=p_question_id and q.room_id=p_room_id;
  if not found then raise exception 'Question not found'; end if;
  select k.answer_value into v_key from private.battle_answer_keys k where k.question_id=p_question_id;
  select v.opened_at into v_opened from public.battle_question_views v where v.room_id=p_room_id and v.question_id=p_question_id and v.user_id=auth.uid();
  if v_opened is null then raise exception 'Open the question before answering'; end if;
  select r.time_limit_seconds into v_limit from public.battle_rooms r where r.id=p_room_id and r.status='in_progress' and now()<=r.started_at+make_interval(secs=>r.time_limit_seconds);
  if v_limit is null then raise exception 'Match time has expired'; end if;
  v_elapsed:=greatest(0,least(v_limit*1000,(extract(epoch from (now()-v_opened))*1000)::integer));
  v_correct:=lower(trim(p_answer))=lower(trim(v_key));
  v_points:=case when v_correct then v_q.points+floor(50*greatest(0,1-(v_elapsed::numeric/(v_limit*1000)) ))::integer else 0 end;
  insert into public.battle_answers(room_id,question_id,user_id,submitted_answer,is_correct,points_awarded,elapsed_ms)
  values(p_room_id,p_question_id,auth.uid(),p_answer,v_correct,v_points,v_elapsed);
  update public.battle_room_players set score=score+v_points,correct_count=correct_count+(case when v_correct then 1 else 0 end)
  where room_id=p_room_id and user_id=auth.uid();
  return query select v_correct,v_points,v_elapsed,v_q.explanation_uz;
end;
$$;
revoke all on function public.battle_submit_answer(uuid,bigint,text) from public,anon;
grant execute on function public.battle_submit_answer(uuid,bigint,text) to authenticated;

alter table public.battle_chat_messages
  add constraint battle_chat_no_contact_details
  check (
    body !~* '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}'
    and body !~* '(https?://|www\.)'
    and body !~ '[0-9]{7,}'
  );
;
