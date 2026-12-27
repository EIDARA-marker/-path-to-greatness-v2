UPDATE public.profiles
SET username = 'learner_' || substr(replace(id::text, '-', ''), 1, 12)
WHERE username IS NULL OR btrim(username) = '';
