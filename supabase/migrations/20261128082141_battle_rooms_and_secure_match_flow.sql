
create table if not exists private.user_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null default 'free' check (tier in ('free','pro')),
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
revoke all on private.user_entitlements from public, anon, authenticated;

create or replace function private.battle_tier(p_user_id uuid)
returns text language sql stable security definer set search_path=''
as $$
  select case when e.tier='pro' and (e.expires_at is null or e.expires_at>now()) then 'pro' else 'free' end
  from (select 1) seed
  left join private.user_entitlements e on e.user_id=p_user_id;
$$;
revoke all on function private.battle_tier(uuid) from public;

create table public.battle_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[0-9]{6}$'),
  host_id uuid not null references auth.users(id) on delete cascade,
  visibility text not null default 'public' check (visibility in ('public','private')),
  mode text not null check (mode in ('vocabulary','grammar','mixed')),
  selected_unit_ids bigint[] not null default '{}'::bigint[],
  selected_topic_ids bigint[] not null default '{}'::bigint[],
  question_count integer not null check (question_count between 5 and 30),
  time_limit_seconds integer not null check (time_limit_seconds between 60 and 3600),
  max_players integer not null check (max_players between 2 and 8),
  status text not null default 'waiting' check (status in ('waiting','in_progress','completed','cancelled')),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index battle_rooms_lobby_idx on public.battle_rooms(status,visibility,created_at desc);
create index battle_rooms_host_idx on public.battle_rooms(host_id);

create table public.battle_room_players (
  room_id uuid not null references public.battle_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating_scope text not null default 'free' check (rating_scope in ('free','pro')),
  ready boolean not null default false,
  score integer not null default 0 check (score>=0),
  correct_count integer not null default 0 check (correct_count>=0),
  joined_at timestamptz not null default now(),
  finished_at timestamptz,
  rating_before integer,
  rating_after integer,
  primary key(room_id,user_id)
);
create index battle_room_players_user_idx on public.battle_room_players(user_id);

create table public.battle_room_questions (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.battle_rooms(id) on delete cascade,
  question_order integer not null,
  source_type text not null check(source_type in ('vocabulary','grammar')),
  source_id bigint not null,
  prompt text not null,
  choices jsonb not null check(jsonb_typeof(choices)='array' and jsonb_array_length(choices)>=2),
  explanation_uz text not null default '',
  points integer not null default 100 check(points>0),
  created_at timestamptz not null default now(),
  unique(room_id,question_order)
);
create index battle_room_questions_room_idx on public.battle_room_questions(room_id,question_order);

create table private.battle_answer_keys (
  question_id bigint primary key references public.battle_room_questions(id) on delete cascade,
  answer_value text not null
);
revoke all on private.battle_answer_keys from public,anon,authenticated;

create table public.battle_question_views (
  room_id uuid not null references public.battle_rooms(id) on delete cascade,
  question_id bigint not null references public.battle_room_questions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  opened_at timestamptz not null default now(),
  primary key(room_id,question_id,user_id)
);

create table public.battle_answers (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.battle_rooms(id) on delete cascade,
  question_id bigint not null references public.battle_room_questions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  submitted_answer text not null,
  is_correct boolean not null,
  points_awarded integer not null default 0,
  elapsed_ms integer not null default 0,
  answered_at timestamptz not null default now(),
  unique(room_id,question_id,user_id)
);
create index battle_answers_room_user_idx on public.battle_answers(room_id,user_id);

create table public.battle_chat_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.battle_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check(char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index battle_chat_room_time_idx on public.battle_chat_messages(room_id,created_at);

create table public.battle_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  rating_scope text not null check(rating_scope in ('free','pro')),
  rating integer not null default 1000 check(rating>=0),
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key(user_id,rating_scope)
);
create table public.battle_rating_history (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.battle_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating_scope text not null check(rating_scope in ('free','pro')),
  rating_before integer not null,
  rating_after integer not null,
  change integer not null,
  created_at timestamptz not null default now(),
  unique(room_id,user_id)
);

alter table public.battle_rooms enable row level security;
alter table public.battle_room_players enable row level security;
alter table public.battle_room_questions enable row level security;
alter table public.battle_question_views enable row level security;
alter table public.battle_answers enable row level security;
alter table public.battle_chat_messages enable row level security;
alter table public.battle_ratings enable row level security;
alter table public.battle_rating_history enable row level security;

create policy "Battle rooms visible to lobby or members" on public.battle_rooms
for select to authenticated using (
  (status='waiting' and visibility='public')
  or exists(select 1 from public.battle_room_players p where p.room_id=id and p.user_id=(select auth.uid()))
);
create policy "Battle room players visible to room members" on public.battle_room_players
for select to authenticated using (
  exists(select 1 from public.battle_room_players me where me.room_id=room_id and me.user_id=(select auth.uid()))
);
create policy "Battle questions visible to room members" on public.battle_room_questions
for select to authenticated using (
  exists(select 1 from public.battle_room_players p where p.room_id=room_id and p.user_id=(select auth.uid()))
);
create policy "Battle answers visible to owner" on public.battle_answers
for select to authenticated using(user_id=(select auth.uid()));
create policy "Battle chat visible to room members" on public.battle_chat_messages
for select to authenticated using (
  exists(select 1 from public.battle_room_players p where p.room_id=room_id and p.user_id=(select auth.uid()))
);
create policy "Battle chat insert by room members" on public.battle_chat_messages
for insert to authenticated with check (
  user_id=(select auth.uid())
  and exists(select 1 from public.battle_room_players p where p.room_id=room_id and p.user_id=(select auth.uid()))
);
create policy "Read own battle ratings" on public.battle_ratings
for select to authenticated using(user_id=(select auth.uid()));
create policy "Read own battle rating history" on public.battle_rating_history
for select to authenticated using(user_id=(select auth.uid()));

revoke insert,update,delete on public.battle_rooms,public.battle_room_players,public.battle_room_questions,public.battle_question_views,public.battle_answers,public.battle_ratings,public.battle_rating_history from anon,authenticated;
grant select on public.battle_rooms,public.battle_room_players,public.battle_room_questions,public.battle_answers,public.battle_chat_messages,public.battle_ratings,public.battle_rating_history to authenticated;
grant insert on public.battle_chat_messages to authenticated;

create or replace function public.battle_create_room(
  p_visibility text,
  p_mode text,
  p_unit_ids bigint[],
  p_topic_ids bigint[],
  p_question_count integer,
  p_time_limit_seconds integer,
  p_max_players integer
) returns table(room_id uuid,room_code text)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_code text; v_tier text;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if p_visibility not in ('public','private') or p_mode not in ('vocabulary','grammar','mixed') then raise exception 'Invalid room settings'; end if;
  if p_question_count not between 5 and 30 or p_time_limit_seconds not between 60 and 3600 or p_max_players not between 2 and 8 then raise exception 'Invalid match limits'; end if;
  if p_mode in ('vocabulary','mixed') and coalesce(cardinality(p_unit_ids),0)=0 then raise exception 'Select at least one vocabulary unit'; end if;
  if p_mode in ('grammar','mixed') and coalesce(cardinality(p_topic_ids),0)=0 then raise exception 'Select at least one grammar topic'; end if;
  if p_mode in ('vocabulary','mixed') and exists(select 1 from unnest(p_unit_ids) x(id) left join public.vocab_units u on u.id=x.id where u.id is null or not u.is_published) then raise exception 'Invalid vocabulary unit selection'; end if;
  if p_mode in ('grammar','mixed') and exists(select 1 from unnest(p_topic_ids) x(id) left join public.grammar_topics g on g.id=x.id where g.id is null or not g.is_published) then raise exception 'Invalid grammar topic selection'; end if;
  v_tier:=private.battle_tier(v_uid);
  insert into public.battle_ratings(user_id,rating_scope) values(v_uid,v_tier) on conflict do nothing;
  loop
    v_code:=lpad(floor(random()*1000000)::integer::text,6,'0');
    exit when not exists(select 1 from public.battle_rooms r where r.room_code=v_code);
  end loop;
  insert into public.battle_rooms(room_code,host_id,visibility,mode,selected_unit_ids,selected_topic_ids,question_count,time_limit_seconds,max_players)
  values(v_code,v_uid,p_visibility,p_mode,coalesce(p_unit_ids,'{}'::bigint[]),coalesce(p_topic_ids,'{}'::bigint[]),p_question_count,p_time_limit_seconds,p_max_players)
  returning id into room_id;
  insert into public.battle_room_players(room_id,user_id,rating_scope,ready) values(room_id,v_uid,v_tier,true);
  return query select room_id,v_code;
end;
$$;

create or replace function public.battle_join_room(p_room_code text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_room public.battle_rooms%rowtype; v_tier text;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  select * into v_room from public.battle_rooms where room_code=trim(p_room_code) for update;
  if not found or v_room.status<>'waiting' then raise exception 'Room not found or already started'; end if;
  if exists(select 1 from public.battle_room_players where room_id=v_room.id and user_id=v_uid) then return v_room.id; end if;
  if (select count(*) from public.battle_room_players where room_id=v_room.id)>=v_room.max_players then raise exception 'Room is full'; end if;
  v_tier:=private.battle_tier(v_uid);
  insert into public.battle_ratings(user_id,rating_scope) values(v_uid,v_tier) on conflict do nothing;
  insert into public.battle_room_players(room_id,user_id,rating_scope) values(v_room.id,v_uid,v_tier);
  return v_room.id;
end;
$$;

create or replace function public.battle_set_ready(p_room_id uuid,p_ready boolean)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.battle_room_players p set ready=p_ready
  from public.battle_rooms r
  where p.room_id=p_room_id and p.user_id=auth.uid() and r.id=p_room_id and r.status='waiting';
  if not found then raise exception 'Room is not waiting or player not found'; end if;
  return true;
end;
$$;

create or replace function public.battle_start_room(p_room_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare r public.battle_rooms%rowtype; v_row record; v_qid bigint; v_order integer:=0; v_vocab_count integer; v_grammar_count integer; v_choices jsonb; v_answer text;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into r from public.battle_rooms where id=p_room_id for update;
  if not found or r.host_id<>auth.uid() or r.status<>'waiting' then raise exception 'Only the host can start a waiting room'; end if;
  if (select count(*) from public.battle_room_players where room_id=p_room_id)<2 then raise exception 'At least two players are required'; end if;
  if exists(select 1 from public.battle_room_players where room_id=p_room_id and not ready) then raise exception 'Every player must be ready'; end if;
  delete from public.battle_room_questions where room_id=p_room_id;
  v_vocab_count:=case when r.mode='vocabulary' then r.question_count when r.mode='mixed' then ceil(r.question_count/2.0)::integer else 0 end;
  v_grammar_count:=r.question_count-v_vocab_count;
  if v_vocab_count>0 then
    for v_row in
      select w.id,w.word,w.translation_uz
      from public.vocab_words w
      where w.unit_id=any(r.selected_unit_ids) and length(trim(w.translation_uz))>0
      order by random() limit v_vocab_count
    loop
      select jsonb_agg(z.choice) into v_choices from (
        select c.choice from (
          select v_row.translation_uz as choice
          union
          select w.translation_uz from public.vocab_words w
          where w.unit_id=any(r.selected_unit_ids) and w.id<>v_row.id and length(trim(w.translation_uz))>0
          order by random() limit 3
        ) c order by random()
      ) z;
      insert into public.battle_room_questions(room_id,question_order,source_type,source_id,prompt,choices,explanation_uz)
      values(p_room_id,v_order+1,'vocabulary',v_row.id,'What is the Uzbek meaning of "'||v_row.word||'"?',coalesce(v_choices,'[]'::jsonb),'Correct translation: '||v_row.translation_uz)
      returning id into v_qid;
      insert into private.battle_answer_keys(question_id,answer_value) values(v_qid,v_row.translation_uz);
      v_order:=v_order+1;
    end loop;
  end if;
  if v_grammar_count>0 then
    for v_row in
      select q.id,q.prompt,q.choices,q.explanation_uz,k.answer_value,q.points
      from public.quiz_questions q
      join private.quiz_answer_keys k on k.question_id=q.id
      where q.content_type='grammar' and q.published=true and q.grammar_topic_id=any(r.selected_topic_ids)
      order by random() limit v_grammar_count
    loop
      insert into public.battle_room_questions(room_id,question_order,source_type,source_id,prompt,choices,explanation_uz,points)
      values(p_room_id,v_order+1,'grammar',v_row.id,v_row.prompt,v_row.choices,v_row.explanation_uz,v_row.points)
      returning id into v_qid;
      insert into private.battle_answer_keys(question_id,answer_value) values(v_qid,v_row.answer_value);
      v_order:=v_order+1;
    end loop;
  end if;
  if v_order<>r.question_count then raise exception 'Not enough questions for the selected content'; end if;
  update public.battle_rooms set status='in_progress',started_at=now() where id=p_room_id;
  return v_order;
end;
$$;

create or replace function public.battle_get_question(p_room_id uuid,p_question_order integer)
returns table(question_id bigint,question_order integer,prompt text,choices jsonb,points integer)
language plpgsql security definer set search_path=''
as $$
declare v_q public.battle_room_questions%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if not exists(select 1 from public.battle_room_players where room_id=p_room_id and user_id=auth.uid()) then raise exception 'Not a room member'; end if;
  if not exists(select 1 from public.battle_rooms where id=p_room_id and status='in_progress') then raise exception 'Match is not active'; end if;
  select * into v_q from public.battle_room_questions where room_id=p_room_id and battle_room_questions.question_order=p_question_order;
  if not found then raise exception 'Question not found'; end if;
  insert into public.battle_question_views(room_id,question_id,user_id) values(p_room_id,v_q.id,auth.uid()) on conflict do nothing;
  return query select v_q.id,v_q.question_order,v_q.prompt,v_q.choices,v_q.points;
end;
$$;

create or replace function public.battle_submit_answer(p_room_id uuid,p_question_id bigint,p_answer text)
returns table(is_correct boolean,points_awarded integer,elapsed_ms integer,explanation_uz text)
language plpgsql security definer set search_path=''
as $$
declare v_q public.battle_room_questions%rowtype; v_key text; v_opened timestamptz; v_elapsed integer; v_limit integer; v_correct boolean; v_points integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if not exists(select 1 from public.battle_room_players where room_id=p_room_id and user_id=auth.uid()) then raise exception 'Not a room member'; end if;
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

create or replace function public.battle_finish_room(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare r public.battle_rooms%rowtype; p record; v_top integer; v_before integer; v_after integer; v_delta integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into r from public.battle_rooms where id=p_room_id for update;
  if not found or r.host_id<>auth.uid() or r.status<>'in_progress' then raise exception 'Only the host can finish an active match'; end if;
  if now()<r.started_at+make_interval(secs=>r.time_limit_seconds)
     and exists(select 1 from public.battle_room_players p where p.room_id=p_room_id and (select count(*) from public.battle_answers a where a.room_id=p_room_id and a.user_id=p.user_id)<r.question_count)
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

revoke all on function public.battle_create_room(text,text,bigint[],bigint[],integer,integer,integer) from public;
revoke all on function public.battle_join_room(text) from public;
revoke all on function public.battle_set_ready(uuid,boolean) from public;
revoke all on function public.battle_start_room(uuid) from public;
revoke all on function public.battle_get_question(uuid,integer) from public;
revoke all on function public.battle_submit_answer(uuid,bigint,text) from public;
revoke all on function public.battle_finish_room(uuid) from public;
grant execute on function public.battle_create_room(text,text,bigint[],bigint[],integer,integer,integer) to authenticated;
grant execute on function public.battle_join_room(text) to authenticated;
grant execute on function public.battle_set_ready(uuid,boolean) to authenticated;
grant execute on function public.battle_start_room(uuid) to authenticated;
grant execute on function public.battle_get_question(uuid,integer) to authenticated;
grant execute on function public.battle_submit_answer(uuid,bigint,text) to authenticated;
grant execute on function public.battle_finish_room(uuid) to authenticated;

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='battle_rooms') then alter publication supabase_realtime add table public.battle_rooms; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='battle_room_players') then alter publication supabase_realtime add table public.battle_room_players; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='battle_chat_messages') then alter publication supabase_realtime add table public.battle_chat_messages; end if;
end $$;
;
