
create or replace function public.battle_get_question(p_room_id uuid,p_question_order integer)
returns table(question_id bigint,question_order integer,prompt text,choices jsonb,points integer)
language plpgsql security definer set search_path=''
as $$
declare v_q public.battle_room_questions%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if not exists(select 1 from public.battle_room_players rp where rp.room_id=p_room_id and rp.user_id=auth.uid() and rp.finished_at is null) then raise exception 'Player is not active in this match'; end if;
  if not exists(select 1 from public.battle_rooms r where r.id=p_room_id and r.status='in_progress') then raise exception 'Match is not active'; end if;
  select * into v_q from public.battle_room_questions q where q.room_id=p_room_id and q.question_order=p_question_order;
  if not found then raise exception 'Question not found'; end if;
  insert into public.battle_question_views(room_id,question_id,user_id) values(p_room_id,v_q.id,auth.uid()) on conflict do nothing;
  return query select v_q.id,v_q.question_order,v_q.prompt,v_q.choices,v_q.points;
end;
$$;
revoke all on function public.battle_get_question(uuid,integer) from public,anon;
grant execute on function public.battle_get_question(uuid,integer) to authenticated;

create or replace function public.battle_submit_answer(p_room_id uuid,p_question_id bigint,p_answer text)
returns table(is_correct boolean,points_awarded integer,elapsed_ms integer,explanation_uz text)
language plpgsql security definer set search_path=''
as $$
declare v_q public.battle_room_questions%rowtype; v_key text; v_opened timestamptz; v_elapsed integer; v_limit integer; v_correct boolean; v_points integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_answer is null or char_length(trim(p_answer)) not between 1 and 300 then raise exception 'Invalid answer'; end if;
  if not exists(select 1 from public.battle_room_players rp where rp.room_id=p_room_id and rp.user_id=auth.uid() and rp.finished_at is null) then raise exception 'Player is not active in this match'; end if;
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
;
