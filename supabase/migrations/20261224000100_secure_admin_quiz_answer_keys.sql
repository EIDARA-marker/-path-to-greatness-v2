-- Keep quiz answer keys private and expose them only through admin-checked RPCs.
alter table public.quiz_questions drop column if exists correct_answer;

create or replace function public.admin_get_quiz_answer_keys(p_question_ids bigint[])
returns table(question_id bigint, answer_value text)
language plpgsql
security definer
set search_path=''
as $$
begin
  if auth.uid() is null or not private.is_admin(auth.uid()) then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  return query
    select k.question_id, k.answer_value
    from private.quiz_answer_keys k
    where k.question_id = any(coalesce(p_question_ids, '{}'::bigint[]));
end;
$$;

create or replace function public.admin_upsert_quiz_answer_key(p_question_id bigint, p_answer_value text)
returns void
language plpgsql
security definer
set search_path=''
as $$
begin
  if auth.uid() is null or not private.is_admin(auth.uid()) then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  if p_answer_value is null or btrim(p_answer_value) = '' then
    raise exception 'Answer key cannot be empty' using errcode='22023';
  end if;
  if not exists (select 1 from public.quiz_questions q where q.id=p_question_id) then
    raise exception 'Quiz question not found' using errcode='22023';
  end if;
  insert into private.quiz_answer_keys(question_id, answer_value)
  values (p_question_id, btrim(p_answer_value))
  on conflict (question_id) do update set answer_value=excluded.answer_value;
end;
$$;

revoke all on function public.admin_get_quiz_answer_keys(bigint[]) from public, anon;
revoke all on function public.admin_upsert_quiz_answer_key(bigint,text) from public, anon;
grant execute on function public.admin_get_quiz_answer_keys(bigint[]) to authenticated;
grant execute on function public.admin_upsert_quiz_answer_key(bigint,text) to authenticated;