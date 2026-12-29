-- The Speaking audio uploader targets this private bucket. The owner-scoped
-- object policies are created by the existing storage policy migration; this
-- migration ensures the bucket itself exists with matching upload limits.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'speaking-recordings',
  'speaking-recordings',
  false,
  12582912,
  array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Do not grant public access to audio recordings. Existing owner-only
-- SELECT/INSERT/DELETE policies remain responsible for per-user isolation.
