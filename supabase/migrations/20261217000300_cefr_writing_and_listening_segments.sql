-- Align database validation with current CEFR and IELTS paper structures.
create or replace function public.start_full_exam(p_track text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paper public.exam_papers%rowtype;
  v_attempt uuid;
  v_sections jsonb;
  v_expected integer[];
  v_durations integer[];
  v_i integer;
  v_audio_count integer;
  v_plays integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_track not in ('CEFR','IELTS') then raise exception 'INVALID_TRACK'; end if;
  select * into v_paper from public.exam_papers
    where track = p_track and published = true
    order by version desc limit 1;
  if not found then raise exception 'NO_PUBLISHED_PAPER'; end if;
  v_sections := v_paper.sections;
  if jsonb_typeof(v_sections) <> 'array' or jsonb_array_length(v_sections) <> 4 then
    raise exception 'PAPER_MUST_HAVE_FOUR_SECTIONS';
  end if;
  if p_track = 'CEFR' then
    v_expected := array[35,35,3,3];
    v_durations := array[2700,3600,3600,900];
    v_audio_count := 6; v_plays := 2;
  else
    v_expected := array[40,40,2,3];
    v_durations := array[1800,3600,3600,840];
    v_audio_count := 4; v_plays := 1;
  end if;
  for v_i in 0..3 loop
    if coalesce(v_sections->v_i->>'id','') <> (array['listening','reading','writing','speaking'])[v_i+1] then
      raise exception 'INVALID_SECTION_ORDER';
    end if;
    if jsonb_array_length(coalesce(v_sections->v_i->'items','[]'::jsonb)) <> v_expected[v_i+1] then
      raise exception 'INVALID_QUESTION_COUNT';
    end if;
    if coalesce((v_sections->v_i->>'duration_seconds')::integer,0) <> v_durations[v_i+1] then
      raise exception 'INVALID_SECTION_DURATION';
    end if;
    if v_i=0 then
      if jsonb_array_length(coalesce(v_sections->0->'audio_segments','[]'::jsonb)) <> v_audio_count then
        raise exception 'INVALID_LISTENING_AUDIO_SEGMENTS';
      end if;
      if coalesce((v_sections->0->>'plays_allowed')::integer,0) <> v_plays then
        raise exception 'INVALID_LISTENING_REPLAY_LIMIT';
      end if;
      if v_sections->0 ? 'transcript' then raise exception 'LISTENING_TRANSCRIPT_MUST_NOT_BE_SENT_TO_CLIENT'; end if;
      if exists(select 1 from jsonb_array_elements(v_sections->0->'audio_segments') seg where seg ? 'transcript') then
        raise exception 'LISTENING_TRANSCRIPT_MUST_NOT_BE_SENT_TO_CLIENT';
      end if;
    end if;
  end loop;
  insert into public.exam_attempts(user_id,paper_id,track,paper_version,paper_snapshot,section_deadline)
  values(auth.uid(),v_paper.id,p_track,v_paper.version,
    jsonb_build_object('title',v_paper.title,'sections',v_sections),
    now() + make_interval(secs => v_durations[1]))
  returning id into v_attempt;
  insert into private.exam_attempt_keys(attempt_id,answer_keys) values(v_attempt,v_paper.answer_keys);
  return v_attempt;
end;
$$;
revoke all on function public.start_full_exam(text) from public, anon;
grant execute on function public.start_full_exam(text) to authenticated;
