alter table public.speaking_prompts add column if not exists image_path text;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('exam-speaking-images','exam-speaking-images',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "Exam speaking images authenticated playback" on storage.objects;
create policy "Exam speaking images authenticated playback" on storage.objects
for select to authenticated using(bucket_id='exam-speaking-images');

drop policy if exists "Exam speaking images admin upload" on storage.objects;
create policy "Exam speaking images admin upload" on storage.objects
for insert to authenticated with check(bucket_id='exam-speaking-images' and public.current_user_is_admin());

drop policy if exists "Exam speaking images admin update" on storage.objects;
create policy "Exam speaking images admin update" on storage.objects
for update to authenticated using(bucket_id='exam-speaking-images' and public.current_user_is_admin())
with check(bucket_id='exam-speaking-images' and public.current_user_is_admin());

drop policy if exists "Exam speaking images admin delete" on storage.objects;
create policy "Exam speaking images admin delete" on storage.objects
for delete to authenticated using(bucket_id='exam-speaking-images' and public.current_user_is_admin());
