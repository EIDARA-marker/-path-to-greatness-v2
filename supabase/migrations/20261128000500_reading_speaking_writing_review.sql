-- Extend core content types: Reading, Speaking, Writing, spaced review
create table if not exists public.reading_materials(
 id bigint generated always as identity primary key,
 title text not null,
 cefr_level text not null check(cefr_level in ('A1','A2','B1','B2','C1','C2')),
 passage text not null,
 translation_uz text not null default '',
 vocabulary_notes jsonb not null default '[]'::jsonb,
 published boolean not null default false,
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
alter table public.reading_materials enable row level security;
create policy "Published or admin reading visible" on public.reading_materials for select to anon,authenticated using(published or private.is_admin((select auth.uid())));
create policy "Admin insert reading" on public.reading_materials for insert to authenticated with check(private.is_admin((select auth.uid())));
create policy "Admin update reading" on public.reading_materials for update to authenticated using(private.is_admin((select auth.uid()))) with check(private.is_admin((select auth.uid())));
create policy "Admin delete reading" on public.reading_materials for delete to authenticated using(private.is_admin((select auth.uid())));
grant select on public.reading_materials to anon,authenticated;
grant insert,update,delete on public.reading_materials to authenticated;
alter table public.quiz_questions add column if not exists reading_material_id bigint references public.reading_materials(id) on delete set null;

create table if not exists public.speaking_prompts(
 id bigint generated always as identity primary key,
 title text not null,
 prompt text not null,
 cefr_level text not null check(cefr_level in ('A1','A2','B1','B2','C1','C2')),
 suggested_duration_seconds integer not null default 60 check(suggested_duration_seconds between 15 and 600),
 guidance_uz text not null default '',
 published boolean not null default false,
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
alter table public.speaking_prompts enable row level security;
create policy "Published or admin speaking prompts visible" on public.speaking_prompts for select to authenticated using(published or private.is_admin((select auth.uid())));
create policy "Admin insert speaking prompt" on public.speaking_prompts for insert to authenticated with check(private.is_admin((select auth.uid())));
create policy "Admin update speaking prompt" on public.speaking_prompts for update to authenticated using(private.is_admin((select auth.uid()))) with check(private.is_admin((select auth.uid())));
create policy "Admin delete speaking prompt" on public.speaking_prompts for delete to authenticated using(private.is_admin((select auth.uid())));
grant select,insert,update,delete on public.speaking_prompts to authenticated;

create table if not exists public.writing_tasks(
 id bigint generated always as identity primary key,
 title text not null,
 prompt text not null,
 cefr_level text not null check(cefr_level in ('A1','A2','B1','B2','C1','C2')),
 min_words integer not null default 50 check(min_words>0),
 max_words integer not null default 150 check(max_words>=min_words),
 guidance_uz text not null default '',
 published boolean not null default false,
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
alter table public.writing_tasks enable row level security;
create policy "Published or admin writing tasks visible" on public.writing_tasks for select to authenticated using(published or private.is_admin((select auth.uid())));
create policy "Admin insert writing tasks" on public.writing_tasks for insert to authenticated with check(private.is_admin((select auth.uid())));
create policy "Admin update writing tasks" on public.writing_tasks for update to authenticated using(private.is_admin((select auth.uid()))) with check(private.is_admin((select auth.uid())));
create policy "Admin delete writing tasks" on public.writing_tasks for delete to authenticated using(private.is_admin((select auth.uid())));
grant select,insert,update,delete on public.writing_tasks to authenticated;

create table if not exists public.writing_submissions(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 task_id bigint not null references public.writing_tasks(id) on delete restrict,
 response_text text not null,
 word_count integer not null default 0 check(word_count>=0),
 feedback jsonb,
 submitted_at timestamptz not null default now()
);
alter table public.writing_submissions enable row level security;
create policy "Users read own writing submissions" on public.writing_submissions for select to authenticated using((select auth.uid())=user_id);
create policy "Users insert own writing submissions" on public.writing_submissions for insert to authenticated with check((select auth.uid())=user_id);
grant select,insert on public.writing_submissions to authenticated;

create table if not exists public.review_queue(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 item_type text not null check(item_type in ('vocabulary','grammar')),
 item_id bigint not null,
 due_at timestamptz not null default now(),
 interval_days integer not null default 0 check(interval_days>=0),
 repetitions integer not null default 0 check(repetitions>=0),
 ease_factor numeric(3,2) not null default 2.50 check(ease_factor>=1.30),
 last_reviewed_at timestamptz,
 unique(user_id,item_type,item_id)
);
alter table public.review_queue enable row level security;
create policy "Users manage their review queue" on public.review_queue for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
grant select,insert,update,delete on public.review_queue to authenticated;
create index if not exists reading_materials_level_idx on public.reading_materials(cefr_level,published);
create index if not exists speaking_prompts_level_idx on public.speaking_prompts(cefr_level,published);
create index if not exists writing_tasks_level_idx on public.writing_tasks(cefr_level,published);
create index if not exists review_queue_due_idx on public.review_queue(user_id,due_at);
