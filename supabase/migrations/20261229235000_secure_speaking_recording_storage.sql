-- Private, per-user access to speaking recordings uploaded by Skills Practice.
-- The AI Edge Function fetches these files through the authenticated Storage endpoint.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('speaking-recordings', 'speaking-recordings', false, 12582912,
  array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav']::text[])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload own speaking recordings" on storage.objects;
create policy "Users can upload own speaking recordings"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'speaking-recordings'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can read own speaking recordings" on storage.objects;
create policy "Users can read own speaking recordings"
on storage.objects for select to authenticated
using (
  bucket_id = 'speaking-recordings'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can delete own speaking recordings" on storage.objects;
create policy "Users can delete own speaking recordings"
on storage.objects for delete to authenticated
using (
  bucket_id = 'speaking-recordings'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
