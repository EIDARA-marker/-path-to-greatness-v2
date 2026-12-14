alter table public.listening_materials add column if not exists is_exam_material boolean not null default false;
alter table public.reading_materials add column if not exists is_exam_material boolean not null default false;
alter table public.speaking_prompts
  add column if not exists exam_variant text not null default 'multilevel',
  add column if not exists exam_part integer not null default 1,
  add column if not exists is_exam_material boolean not null default false;
alter table public.writing_tasks
  add column if not exists exam_variant text not null default 'multilevel',
  add column if not exists is_exam_material boolean not null default false;
alter table public.speaking_prompts drop constraint if exists speaking_prompts_exam_variant_check;
alter table public.speaking_prompts add constraint speaking_prompts_exam_variant_check check (exam_variant in ('multilevel','academic','general','standard'));
alter table public.writing_tasks drop constraint if exists writing_tasks_exam_variant_check;
alter table public.writing_tasks add constraint writing_tasks_exam_variant_check check (exam_variant in ('multilevel','academic','general','standard'));
update public.writing_tasks set is_exam_material=true, exam_variant=case when id=7 then 'academic' when id=8 then 'general' else 'standard' end where id in (7,8,9);
update public.speaking_prompts set is_exam_material=true, exam_variant='multilevel' where title like 'Multilevel Speaking · %';