insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=2097152,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "Users upload own profile avatars" on storage.objects;
create policy "Users upload own profile avatars"
on storage.objects for insert to authenticated
with check (
 bucket_id='avatars'
 and (storage.foldername(name))[1]=(select auth.uid()::text)
 and lower(storage.extension(name)) in ('jpg','jpeg','png','webp')
);

drop policy if exists "Users delete own profile avatars" on storage.objects;
create policy "Users delete own profile avatars"
on storage.objects for delete to authenticated
using (
 bucket_id='avatars'
 and (storage.foldername(name))[1]=(select auth.uid()::text)
);
