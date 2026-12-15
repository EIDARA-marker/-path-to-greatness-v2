-- Make CEFR and IELTS writing tasks first-class database content.
alter table public.writing_tasks
  add column if not exists task_type text not null default 'CEFR',
  add column if not exists task_kind text not null default 'CEFR Writing',
  add column if not exists criteria jsonb not null default '[]'::jsonb;

alter table public.writing_tasks
  drop constraint if exists writing_tasks_cefr_level_check;

alter table public.writing_tasks
  add constraint writing_tasks_cefr_level_check
  check (cefr_level = any (array['A1','A2','B1','B2','C1','C2','IELTS']::text[]));

alter table public.writing_tasks
  drop constraint if exists writing_tasks_task_type_check;

alter table public.writing_tasks
  add constraint writing_tasks_task_type_check
  check (task_type = any (array['CEFR','IELTS']::text[]));

create unique index if not exists writing_tasks_task_type_title_uidx
  on public.writing_tasks (task_type, lower(title));

create index if not exists writing_tasks_published_type_sort_idx
  on public.writing_tasks (task_type, published, sort_order);

with seed(title, prompt, task_kind, min_words, max_words, guidance_uz, criteria, sort_order) as (
  values
    (
      'Changes in public transport',
      E'The table below shows the percentage of commuters using four forms of transport in a city in 2000 and 2025.\n\nCar: 2000 — 48%, 2025 — 35%\nBus: 2000 — 30%, 2025 — 32%\nTrain: 2000 — 15%, 2025 — 24%\nBicycle: 2000 — 7%, 2025 — 9%\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.',
      'Task 1 · Academic', 150, 220,
      'Asosiy o‘zgarishlarni umumlashtiring, muhim raqamlarni taqqoslang va shaxsiy fikr bildirmang.',
      '["Accurate overview","Key features and comparisons","Data selection","Coherence and lexical accuracy"]'::jsonb,
      100
    ),
    (
      'Letter about a course',
      E'You recently completed a short course at a local college. Write a letter to the course director.\n\n• Explain which course you attended.\n• Describe what you enjoyed about it.\n• Suggest one improvement for future students.\n\nWrite in an appropriate tone.',
      'Task 1 · General Training', 150, 220,
      'Vaziyatga mos rasmiy yoki norasmiy ohangni tanlang va uchala bandga ham javob bering.',
      '["Purpose clearly stated","All bullet points covered","Appropriate tone","Organisation and language"]'::jsonb,
      101
    ),
    (
      'Technology and education',
      E'Some people believe that online learning will eventually replace traditional classroom education. To what extent do you agree or disagree?\n\nGive reasons for your answer and include relevant examples from your knowledge or experience.',
      'Task 2 · Essay', 250, 350,
      'Aniq pozitsiya bildiring, asosiy fikrlarni sabab va misollar bilan rivojlantiring.',
      '["Clear position","Developed arguments","Relevant examples","Cohesion and vocabulary","Grammar range and accuracy"]'::jsonb,
      102
    )
)
insert into public.writing_tasks
  (title, prompt, cefr_level, min_words, max_words, guidance_uz, published, sort_order, task_type, task_kind, criteria)
select
  s.title, s.prompt, 'IELTS', s.min_words, s.max_words, s.guidance_uz, true, s.sort_order, 'IELTS', s.task_kind, s.criteria
from seed s
where not exists (
  select 1 from public.writing_tasks existing
  where existing.task_type = 'IELTS' and lower(existing.title) = lower(s.title)
);
