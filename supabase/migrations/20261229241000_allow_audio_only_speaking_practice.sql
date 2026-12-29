-- Audio-only Speaking submissions are valid when a private recording is attached.
-- Writing submissions still require non-empty text and keep their word-count validation.
create or replace function private.guard_practice_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_word_count integer;
begin
  new.response_text := btrim(coalesce(new.response_text, ''));

  if tg_table_name = 'writing_submissions' then
    if new.response_text = '' then
      raise exception 'SUBMISSION_TEXT_REQUIRED' using errcode = '23514';
    end if;
    v_word_count := cardinality(regexp_split_to_array(new.response_text, '\s+'));
    new.word_count := v_word_count;

  elsif tg_table_name = 'speaking_submissions' then
    new.audio_path := nullif(btrim(coalesce(new.audio_path, '')), '');

    if new.audio_path is null then
      if new.response_text = '' then
        raise exception 'SPEAKING_TEXT_OR_AUDIO_REQUIRED' using errcode = '23514';
      end if;
      v_word_count := cardinality(regexp_split_to_array(new.response_text, '\s+'));
      if v_word_count < 3 then
        raise exception 'SPEAKING_RESPONSE_TOO_SHORT' using errcode = '23514';
      end if;
    else
      if left(new.audio_path, 1) = '/'
        or position('..' in new.audio_path) > 0
        or split_part(new.audio_path, '/', 1) <> new.user_id::text
        or split_part(new.audio_path, '/', 2) = '' then
        raise exception 'SPEAKING_AUDIO_PATH_INVALID' using errcode = '23514';
      end if;
    end if;
  end if;

  new.submitted_at := now();
  return new;
end;
$function$;
