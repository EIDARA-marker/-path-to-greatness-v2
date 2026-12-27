UPDATE storage.buckets
SET allowed_mime_types = array_append(coalesce(allowed_mime_types, ARRAY[]::text[]), 'audio/mpeg')
WHERE id = 'messenger-media'
  AND NOT ('audio/mpeg' = ANY(coalesce(allowed_mime_types, ARRAY[]::text[])));
