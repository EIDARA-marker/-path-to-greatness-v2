alter table public.listening_materials
  add column if not exists audio_path text,
  add column if not exists exam_variant text not null default 'standard',
  add column if not exists exam_part integer not null default 1,
  add column if not exists audio_source text not null default 'pending_upload';

alter table public.reading_materials
  add column if not exists exam_variant text not null default 'standard',
  add column if not exists exam_part integer not null default 1;

alter table public.listening_materials
  drop constraint if exists listening_materials_exam_variant_check;
alter table public.listening_materials
  add constraint listening_materials_exam_variant_check
  check (exam_variant in ('standard','multilevel','academic','general'));

alter table public.reading_materials
  drop constraint if exists reading_materials_exam_variant_check;
alter table public.reading_materials
  add constraint reading_materials_exam_variant_check
  check (exam_variant in ('standard','multilevel','academic','general'));

alter table public.listening_materials
  drop constraint if exists listening_materials_audio_source_check;
alter table public.listening_materials
  add constraint listening_materials_audio_source_check
  check (audio_source in ('pending_upload','authentic_recording','tts_demo'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exam-listening-audio','exam-listening-audio',false,52428800,
  array['audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/webm','audio/x-wav'])
on conflict (id) do update set public=false,file_size_limit=52428800,
  allowed_mime_types=array['audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/webm','audio/x-wav'];

drop policy if exists "Exam audio authenticated playback" on storage.objects;
create policy "Exam audio authenticated playback" on storage.objects
  for select to authenticated using (bucket_id='exam-listening-audio');

drop policy if exists "Exam audio admin upload" on storage.objects;
create policy "Exam audio admin upload" on storage.objects
  for insert to authenticated with check (bucket_id='exam-listening-audio' and public.current_user_is_admin());

drop policy if exists "Exam audio admin update" on storage.objects;
create policy "Exam audio admin update" on storage.objects
  for update to authenticated using (bucket_id='exam-listening-audio' and public.current_user_is_admin())
  with check (bucket_id='exam-listening-audio' and public.current_user_is_admin());

drop policy if exists "Exam audio admin delete" on storage.objects;
create policy "Exam audio admin delete" on storage.objects
  for delete to authenticated using (bucket_id='exam-listening-audio' and public.current_user_is_admin());
