-- Private speaking recordings: each learner can access only their own folder.
create policy speaking_recordings_insert_own
on storage.objects for insert to authenticated
with check (
  bucket_id = 'speaking-recordings'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy speaking_recordings_select_own
on storage.objects for select to authenticated
using (
  bucket_id = 'speaking-recordings'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy speaking_recordings_delete_own
on storage.objects for delete to authenticated
using (
  bucket_id = 'speaking-recordings'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
