-- Path to Greatness / LVLUP foundational database schema
create schema if not exists private;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;

create or replace function private.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users a where a.user_id = uid);
$$;
revoke all on function private.is_admin(uuid) from public;
grant execute on function private.is_admin(uuid) to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default 'Learner',
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create table public.learner_stats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  xp bigint not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  streak_days integer not null default 0 check (streak_days >= 0),
  last_activity_date date,
  updated_at timestamptz not null default now()
);
alter table public.learner_stats enable row level security;

create table public.vocab_units (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null default '',
  cefr_level text not null default 'A1' check (cefr_level in ('A1','A2','B1','B2','C1','C2')),
  book_source text,
  unit_number integer not null default 1,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique(book_source, unit_number, cefr_level)
);
alter table public.vocab_units enable row level security;

create table public.vocab_words (
  id bigint generated always as identity primary key,
  unit_id bigint not null references public.vocab_units(id) on delete cascade,
  word text not null,
  pronunciation text not null default '',
  translation_uz text not null default '',
  definition_en text not null default '',
  example_en text not null default '',
  example_uz text not null default '',
  audio_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(unit_id, word)
);
alter table public.vocab_words enable row level security;

create table public.grammar_topics (
  id bigint generated always as identity primary key,
  title text not null,
  cefr_level text not null default 'A1' check (cefr_level in ('A1','A2','B1','B2','C1','C2')),
  explanation_uz text not null default '',
  explanation_en text not null default '',
  examples jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.grammar_topics enable row level security;

create table public.missions (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null default '',
  mission_type text not null default 'daily' check (mission_type in ('daily','weekly','special','long_term')),
  target_count integer not null default 1 check (target_count > 0),
  xp_reward integer not null default 0 check (xp_reward >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.missions enable row level security;

create table public.user_missions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id bigint not null references public.missions(id) on delete cascade,
  progress_count integer not null default 0 check (progress_count >= 0),
  completed_at timestamptz,
  assigned_at timestamptz not null default now(),
  unique(user_id, mission_id)
);
alter table public.user_missions enable row level security;

create table public.lesson_progress (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_kind text not null check (lesson_kind in ('vocabulary','grammar')),
  lesson_id bigint not null,
  status text not null default 'started' check (status in ('started','completed')),
  score integer check (score is null or score between 0 and 100),
  last_seen_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(user_id, lesson_kind, lesson_id)
);
alter table public.lesson_progress enable row level security;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), nullif(new.raw_user_meta_data->>'name',''), 'Learner'))
  on conflict (id) do nothing;
  insert into public.learner_stats(user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

drop trigger if exists on_auth_user_created_pathgreatness on auth.users;
create trigger on_auth_user_created_pathgreatness
after insert on auth.users
for each row execute function private.handle_new_user();

-- Policies
create policy "Profiles readable by signed-in users"
on public.profiles for select to authenticated using (true);
create policy "Profile owner can insert"
on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Profile owner can update profile fields"
on public.profiles for update to authenticated using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Learner can read own stats"
on public.learner_stats for select to authenticated using ((select auth.uid()) = user_id);

create policy "Published vocab units readable"
on public.vocab_units for select to anon, authenticated using (is_published or private.is_admin((select auth.uid())));
create policy "Admins manage vocab units"
on public.vocab_units for all to authenticated using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));

create policy "Published words readable"
on public.vocab_words for select to anon, authenticated using (
  exists (select 1 from public.vocab_units u where u.id = unit_id and (u.is_published or private.is_admin((select auth.uid()))))
);
create policy "Admins manage vocabulary words"
on public.vocab_words for all to authenticated using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));

create policy "Published grammar readable"
on public.grammar_topics for select to anon, authenticated using (is_published or private.is_admin((select auth.uid())));
create policy "Admins manage grammar"
on public.grammar_topics for all to authenticated using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));

create policy "Active missions readable"
on public.missions for select to authenticated using (is_active or private.is_admin((select auth.uid())));
create policy "Admins manage missions"
on public.missions for all to authenticated using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));

create policy "Users read own mission progress"
on public.user_missions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own mission progress"
on public.user_missions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own mission progress"
on public.user_missions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users manage own lesson progress"
on public.lesson_progress for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Explicit API grants; RLS remains the row-level gate
grant select on public.profiles to authenticated;
grant insert, update on public.profiles to authenticated;
grant select on public.learner_stats to authenticated;
grant select on public.vocab_units, public.vocab_words, public.grammar_topics to anon, authenticated;
grant insert, update, delete on public.vocab_units, public.vocab_words, public.grammar_topics to authenticated;
grant select on public.missions to authenticated;
grant insert, update, delete on public.missions to authenticated;
grant select, insert, update on public.user_missions, public.lesson_progress to authenticated;
grant usage, select on all sequences in schema public to authenticated;
