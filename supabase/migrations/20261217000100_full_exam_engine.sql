-- Full CEFR Multilevel + IELTS Academic exam engine.
-- Question papers are authored and published by admins; no unofficial/demo questions are promoted as official.
create schema if not exists private;

create table if not exists public.exam_papers (
  id bigint generated always as identity primary key,
  track text not null check (track in ('CEFR','IELTS')),
  title text not null,
  version integer not null default 1 check (version > 0),
  sections jsonb not null,
  answer_keys jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(track, version),
  check (jsonb_typeof(sections) = 'array'),
  check (jsonb_typeof(answer_keys) = 'object')
);
alter table public.exam_papers enable row level security;
drop policy if exists "Exam paper admins manage" on public.exam_papers;
create policy "Exam paper admins manage" on public.exam_papers
  for all to authenticated using (private.is_admin((select auth.uid())))
  with check (private.is_admin((select auth.uid())));
grant select, insert, update, delete on public.exam_papers to authenticated;
grant usage, select on sequence public.exam_papers_id_seq to authenticated;

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paper_id bigint references public.exam_papers(id) on delete set null,
  track text not null check (track in ('CEFR','IELTS')),
  paper_version integer not null,
  paper_snapshot jsonb not null,
  responses jsonb not null default '{}'::jsonb,
  status text not null default 'in_progress' check (status in ('in_progress','awaiting_speaking','completed','expired','cancelled')),
  section_index integer not null default 0 check (section_index between 0 and 3),
  section_started_at timestamptz not null default now(),
  section_deadline timestamptz not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  objective_correct integer,
  objective_total integer,
  objective_percent numeric(5,2),
  ai_evaluation jsonb,
  speaking_audio_path text,
  created_at timestamptz not null default now()
);
alter table public.exam_attempts enable row level security;
drop policy if exists "Learners read own exam attempts" on public.exam_attempts;
create policy "Learners read own exam attempts" on public.exam_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.exam_attempts to authenticated;
revoke insert, update, delete on public.exam_attempts from anon, authenticated;

create table if not exists public.exam_speaking_submissions (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  transcript text not null default '',
  audio_path text,
  feedback jsonb,
  submitted_at timestamptz not null default now(),
  unique(attempt_id)
);
alter table public.exam_speaking_submissions enable row level security;
create policy "Learners read own exam speaking" on public.exam_speaking_submissions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Learners insert own exam speaking" on public.exam_speaking_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id and exists (
      select 1 from public.exam_attempts a where a.id = attempt_id and a.user_id = (select auth.uid())
    )
  );
create policy "Learners update own exam speaking" on public.exam_speaking_submissions
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update on public.exam_speaking_submissions to authenticated;

create table if not exists private.exam_attempt_keys (
  attempt_id uuid primary key references public.exam_attempts(id) on delete cascade,
  answer_keys jsonb not null
);
alter table private.exam_attempt_keys enable row level security;
revoke all on private.exam_attempt_keys from public, anon, authenticated;

create or replace function public.start_full_exam(p_track text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paper public.exam_papers%rowtype;
  v_attempt uuid;
  v_first jsonb;
  v_sections jsonb;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_track not in ('CEFR','IELTS') then raise exception 'INVALID_TRACK'; end if;
  select * into v_paper from public.exam_papers
    where track = p_track and published = true
    order by version desc limit 1;
  if not found then raise exception 'NO_PUBLISHED_PAPER'; end if;
  v_sections := v_paper.sections;
  if jsonb_array_length(v_sections) <> 4 then raise exception 'PAPER_MUST_HAVE_FOUR_SECTIONS'; end if;
  if coalesce(v_sections->0->>'id','') <> 'listening'
    or coalesce(v_sections->1->>'id','') <> 'reading'
    or coalesce(v_sections->2->>'id','') <> 'writing'
    or coalesce(v_sections->3->>'id','') <> 'speaking' then
    raise exception 'INVALID_SECTION_ORDER';
  end if;
  v_first := v_sections->0;
  insert into public.exam_attempts(user_id,paper_id,track,paper_version,paper_snapshot,section_deadline)
  values(auth.uid(),v_paper.id,p_track,v_paper.version,
    jsonb_build_object('title',v_paper.title,'sections',v_sections - 'answer_keys'),
    now() + make_interval(secs => greatest(1,coalesce((v_first->>'duration_seconds')::integer,1))))
  returning id into v_attempt;
  insert into private.exam_attempt_keys(attempt_id,answer_keys) values(v_attempt,v_paper.answer_keys);
  return v_attempt;
end;
$$;

create or replace function public.save_full_exam_answer(p_attempt uuid,p_section text,p_question text,p_answer jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_a public.exam_attempts%rowtype; v_expected text;
begin
  select * into v_a from public.exam_attempts where id=p_attempt and user_id=auth.uid() for update;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_a.status <> 'in_progress' then raise exception 'ATTEMPT_NOT_ACTIVE'; end if;
  v_expected := v_a.paper_snapshot->'sections'->v_a.section_index->>'id';
  if p_section <> v_expected then raise exception 'WRONG_SECTION'; end if;
  if now() > v_a.section_deadline then raise exception 'SECTION_TIME_EXPIRED'; end if;
  update public.exam_attempts
  set responses = jsonb_set(
    coalesce(responses,'{}'::jsonb),
    array[p_section],
    coalesce(responses->p_section,'{}'::jsonb) || jsonb_build_object(p_question,p_answer),
    true
  )
  where id=p_attempt;
end;
$$;

create or replace function public.advance_full_exam_section(p_attempt uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_a public.exam_attempts%rowtype; v_next jsonb; v_sections jsonb; v_idx integer;
begin
  select * into v_a from public.exam_attempts where id=p_attempt and user_id=auth.uid() for update;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_a.status <> 'in_progress' then raise exception 'ATTEMPT_NOT_ACTIVE'; end if;
  v_sections := v_a.paper_snapshot->'sections';
  v_idx := v_a.section_index;
  if now() < v_a.section_deadline and v_idx < 3 then
    -- Early submission is allowed; the section cannot be reopened afterwards.
    null;
  end if;
  if v_idx >= 3 then raise exception 'LAST_SECTION_USE_FINISH'; end if;
  v_next := v_sections->(v_idx+1);
  update public.exam_attempts
    set section_index=v_idx+1,
        section_started_at=now(),
        section_deadline=now()+make_interval(secs=>greatest(1,coalesce((v_next->>'duration_seconds')::integer,1)))
    where id=p_attempt;
  return jsonb_build_object('section_index',v_idx+1,'section',v_next,'section_deadline',now()+make_interval(secs=>greatest(1,coalesce((v_next->>'duration_seconds')::integer,1))));
end;
$$;

create or replace function public.finish_full_exam(p_attempt uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.exam_attempts%rowtype;
  v_keys jsonb;
  v_section jsonb;
  v_q jsonb;
  v_id text;
  v_correct integer := 0;
  v_total integer := 0;
  v_i integer;
  v_j integer;
  v_section_id text;
  v_expected jsonb;
  v_given jsonb;
  v_status text;
begin
  select * into v_a from public.exam_attempts where id=p_attempt and user_id=auth.uid() for update;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_a.status not in ('in_progress','awaiting_speaking') then raise exception 'ATTEMPT_NOT_ACTIVE'; end if;
  select answer_keys into v_keys from private.exam_attempt_keys where attempt_id=p_attempt;
  for v_i in 0..3 loop
    v_section := v_a.paper_snapshot->'sections'->v_i;
    v_section_id := v_section->>'id';
    if v_section_id in ('listening','reading') then
      for v_j in 0..jsonb_array_length(coalesce(v_section->'items','[]'::jsonb))-1 loop
        v_q := v_section->'items'->v_j;
        v_id := v_q->>'id';
        v_expected := v_keys->v_section_id->v_id;
        if v_expected is not null then
          v_total := v_total + 1;
          v_given := v_a.responses->v_section_id->v_id;
          if lower(trim(coalesce(v_given #>> '{}',''))) = lower(trim(coalesce(v_expected #>> '{}',''))) then
            v_correct := v_correct + 1;
          end if;
        end if;
      end loop;
    end if;
  end loop;
  v_status := case when coalesce(v_a.responses->'speaking','{}'::jsonb) = '{}'::jsonb
    then 'awaiting_speaking' else 'completed' end;
  update public.exam_attempts set status=v_status,completed_at=case when v_status='completed' then now() else null end,
    objective_correct=v_correct,objective_total=v_total,
    objective_percent=case when v_total>0 then round((v_correct::numeric/v_total)*100,2) else null end
    where id=p_attempt;
  return jsonb_build_object('status',v_status,'objective_correct',v_correct,'objective_total',v_total,
    'objective_percent',case when v_total>0 then round((v_correct::numeric/v_total)*100,2) else null end);
end;
$$;

create or replace function public.complete_full_exam_speaking(p_attempt uuid,p_transcript text,p_audio_path text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_a public.exam_attempts%rowtype;
begin
  select * into v_a from public.exam_attempts where id=p_attempt and user_id=auth.uid() for update;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_a.status not in ('in_progress','awaiting_speaking') then raise exception 'ATTEMPT_NOT_ACTIVE'; end if;
  insert into public.exam_speaking_submissions(attempt_id,user_id,transcript,audio_path)
  values(p_attempt,auth.uid(),coalesce(p_transcript,''),p_audio_path)
  on conflict(attempt_id) do update set transcript=excluded.transcript,audio_path=excluded.audio_path,submitted_at=now();
  update public.exam_attempts set responses=jsonb_set(coalesce(responses,'{}'::jsonb),'{speaking}',
    jsonb_build_object('submitted',true),true),speaking_audio_path=p_audio_path,status='completed',completed_at=now()
  where id=p_attempt;
end;
$$;

revoke all on function public.start_full_exam(text) from public, anon;
revoke all on function public.save_full_exam_answer(uuid,text,text,jsonb) from public, anon;
revoke all on function public.advance_full_exam_section(uuid) from public, anon;
revoke all on function public.finish_full_exam(uuid) from public, anon;
revoke all on function public.complete_full_exam_speaking(uuid,text,text) from public, anon;
grant execute on function public.start_full_exam(text) to authenticated;
grant execute on function public.save_full_exam_answer(uuid,text,text,jsonb) to authenticated;
grant execute on function public.advance_full_exam_section(uuid) to authenticated;
grant execute on function public.finish_full_exam(uuid) to authenticated;
grant execute on function public.complete_full_exam_speaking(uuid,text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('exam-speaking','exam-speaking',false,26214400,array['audio/webm','audio/mp4','audio/ogg','audio/mpeg'])
on conflict(id) do nothing;
drop policy if exists "Learners upload own exam audio" on storage.objects;
create policy "Learners upload own exam audio" on storage.objects for insert to authenticated
with check(bucket_id='exam-speaking' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Learners read own exam audio" on storage.objects;
create policy "Learners read own exam audio" on storage.objects for select to authenticated
using(bucket_id='exam-speaking' and (storage.foldername(name))[1]=(select auth.uid())::text);
