
create or replace function private.is_battle_member(p_room_id uuid,p_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(
    select 1 from public.battle_room_players p
    where p.room_id=p_room_id and p.user_id=p_user_id
  );
$$;
revoke all on function private.is_battle_member(uuid,uuid) from public;
grant execute on function private.is_battle_member(uuid,uuid) to authenticated;

drop policy if exists "Battle rooms visible to lobby or members" on public.battle_rooms;
create policy "Battle rooms visible to lobby or members" on public.battle_rooms
for select to authenticated using (
  (status='waiting' and visibility='public')
  or private.is_battle_member(battle_rooms.id,(select auth.uid()))
);

drop policy if exists "Battle room players visible to room members" on public.battle_room_players;
create policy "Battle room players visible to room members" on public.battle_room_players
for select to authenticated using (
  private.is_battle_member(battle_room_players.room_id,(select auth.uid()))
);

drop policy if exists "Battle questions visible to room members" on public.battle_room_questions;
create policy "Battle questions visible to room members" on public.battle_room_questions
for select to authenticated using (
  private.is_battle_member(battle_room_questions.room_id,(select auth.uid()))
);

drop policy if exists "Battle chat visible to room members" on public.battle_chat_messages;
create policy "Battle chat visible to room members" on public.battle_chat_messages
for select to authenticated using (
  private.is_battle_member(battle_chat_messages.room_id,(select auth.uid()))
);

drop policy if exists "Battle chat insert by room members" on public.battle_chat_messages;
create policy "Battle chat insert by room members" on public.battle_chat_messages
for insert to authenticated with check (
  user_id=(select auth.uid())
  and private.is_battle_member(battle_chat_messages.room_id,(select auth.uid()))
);

create or replace function public.battle_start_room(p_room_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare
  r public.battle_rooms%rowtype;
  v_row record;
  v_qid bigint;
  v_order integer:=0;
  v_vocab_count integer;
  v_grammar_count integer;
  v_choices jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into r from public.battle_rooms where id=p_room_id for update;
  if not found or r.host_id<>auth.uid() or r.status<>'waiting' then
    raise exception 'Only the host can start a waiting room';
  end if;
  if (select count(*) from public.battle_room_players where room_id=p_room_id)<2 then
    raise exception 'At least two players are required';
  end if;
  if exists(select 1 from public.battle_room_players where room_id=p_room_id and not ready) then
    raise exception 'Every player must be ready';
  end if;

  delete from public.battle_room_questions where room_id=p_room_id;
  v_vocab_count:=case when r.mode='vocabulary' then r.question_count
                      when r.mode='mixed' then ceil(r.question_count/2.0)::integer else 0 end;
  v_grammar_count:=r.question_count-v_vocab_count;

  if v_vocab_count>0 then
    for v_row in
      select w.id,w.word,w.translation_uz
      from public.vocab_words w
      where w.unit_id=any(r.selected_unit_ids) and length(trim(w.translation_uz))>0
      order by random() limit v_vocab_count
    loop
      select jsonb_agg(shuffled.choice) into v_choices
      from (
        select options.choice
        from (
          select v_row.translation_uz as choice
          union
          select w.translation_uz as choice
          from public.vocab_words w
          where w.unit_id=any(r.selected_unit_ids)
            and w.id<>v_row.id
            and length(trim(w.translation_uz))>0
        ) options
        order by random()
        limit 4
      ) shuffled;
      if coalesce(jsonb_array_length(v_choices),0)<4 then
        raise exception 'Not enough distinct vocabulary options in the selected units';
      end if;
      insert into public.battle_room_questions(room_id,question_order,source_type,source_id,prompt,choices,explanation_uz)
      values(p_room_id,v_order+1,'vocabulary',v_row.id,
        'What is the Uzbek meaning of "'||v_row.word||'"?',v_choices,
        'Correct translation: '||v_row.translation_uz)
      returning id into v_qid;
      insert into private.battle_answer_keys(question_id,answer_value)
      values(v_qid,v_row.translation_uz);
      v_order:=v_order+1;
    end loop;
  end if;

  if v_grammar_count>0 then
    for v_row in
      select q.id,q.prompt,q.choices,q.explanation_uz,k.answer_value,q.points
      from public.quiz_questions q
      join private.quiz_answer_keys k on k.question_id=q.id
      where q.content_type='grammar'
        and q.published=true
        and q.grammar_topic_id=any(r.selected_topic_ids)
      order by random() limit v_grammar_count
    loop
      insert into public.battle_room_questions(room_id,question_order,source_type,source_id,prompt,choices,explanation_uz,points)
      values(p_room_id,v_order+1,'grammar',v_row.id,v_row.prompt,v_row.choices,v_row.explanation_uz,v_row.points)
      returning id into v_qid;
      insert into private.battle_answer_keys(question_id,answer_value)
      values(v_qid,v_row.answer_value);
      v_order:=v_order+1;
    end loop;
  end if;

  if v_order<>r.question_count then
    raise exception 'Not enough questions for the selected content';
  end if;
  update public.battle_rooms set status='in_progress',started_at=now() where id=p_room_id;
  return v_order;
end;
$$;
revoke all on function public.battle_start_room(uuid) from public;
grant execute on function public.battle_start_room(uuid) to authenticated;
;
