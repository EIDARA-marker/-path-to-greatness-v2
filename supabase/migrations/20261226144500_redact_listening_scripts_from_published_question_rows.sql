CREATE OR REPLACE FUNCTION private.prevent_published_exam_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_set_id uuid;
  v_status text;
begin
  if tg_table_name='exam_question_sets' then
    if tg_op='DELETE' and old.status='published' then
      raise exception 'PUBLISHED_EXAM_SET_IMMUTABLE';
    elsif tg_op='UPDATE' and old.status='published' then
      if new.status='retired' and (to_jsonb(new)-'status')=(to_jsonb(old)-'status') then return new; end if;
      raise exception 'PUBLISHED_EXAM_SET_IMMUTABLE';
    end if;
    if tg_op='DELETE' then return old; else return new; end if;
  elsif tg_table_name='exam_questions' then
    v_set_id:=case when tg_op='DELETE' then old.set_id else new.set_id end;
  else
    if tg_op='DELETE' then
      select q.set_id into v_set_id from public.exam_questions q where q.id=old.question_id;
    else
      select q.set_id into v_set_id from public.exam_questions q where q.id=new.question_id;
    end if;
  end if;
  select status into v_status from public.exam_question_sets where id=v_set_id;
  if v_status='published' then
    if tg_table_name='exam_questions' and tg_op='UPDATE'
       and (to_jsonb(new)-'metadata'-'stimulus')=(to_jsonb(old)-'metadata'-'stimulus')
       and (new.stimulus is null or new.stimulus is not distinct from old.stimulus)
       and not (coalesce(new.metadata,'{}'::jsonb) ? 'audio_turns')
       and (coalesce(new.metadata,'{}'::jsonb)-'part_title'-'part_instructions')
           =(coalesce(old.metadata,'{}'::jsonb)-'audio_turns'-'part_title'-'part_instructions')
    then return new; end if;
    raise exception 'PUBLISHED_EXAM_SET_IMMUTABLE';
  end if;
  if tg_op='DELETE' then return old; else return new; end if;
end;
$function$;

update public.exam_questions q
set stimulus=null
from public.exam_question_sets s
where s.id=q.set_id and s.status='published'
  and q.stage='listening' and q.stimulus is not null;
