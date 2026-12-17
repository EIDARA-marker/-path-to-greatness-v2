-- Grade choice, text and multi-select answers without exposing answer keys.
create or replace function public.finish_full_exam(p_attempt uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.exam_attempts%rowtype;
  v_keys jsonb;
  v_section jsonb;
  v_q jsonb;
  v_id text;
  v_correct integer := 0;
  v_total integer := 0;
  v_i integer;
  v_j integer;
  v_section_id text;
  v_expected jsonb;
  v_given jsonb;
  v_status text;
begin
  select * into v_a from public.exam_attempts where id=p_attempt and user_id=auth.uid() for update;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_a.status not in ('in_progress','awaiting_speaking') then raise exception 'ATTEMPT_NOT_ACTIVE'; end if;
  select answer_keys into v_keys from private.exam_attempt_keys where attempt_id=p_attempt;
  for v_i in 0..3 loop
    v_section := v_a.paper_snapshot->'sections'->v_i;
    v_section_id := v_section->>'id';
    if v_section_id in ('listening','reading') then
      for v_j in 0..jsonb_array_length(coalesce(v_section->'items','[]'::jsonb))-1 loop
        v_q := v_section->'items'->v_j;
        v_id := v_q->>'id';
        v_expected := v_keys->v_section_id->v_id;
        if v_expected is not null then
          v_total := v_total + 1;
          v_given := v_a.responses->v_section_id->v_id;
          if v_given = v_expected or (
            jsonb_typeof(v_given)='string' and jsonb_typeof(v_expected)='string'
            and lower(trim(v_given #>> '{}')) = lower(trim(v_expected #>> '{}'))
          ) then
            v_correct := v_correct + 1;
          end if;
        end if;
      end loop;
    end if;
  end loop;
  v_status := case when coalesce(v_a.responses->'speaking','{}'::jsonb) = '{}'::jsonb
    then 'awaiting_speaking' else 'completed' end;
  update public.exam_attempts set status=v_status,completed_at=case when v_status='completed' then now() else null end,
    objective_correct=v_correct,objective_total=v_total,
    objective_percent=case when v_total>0 then round((v_correct::numeric/v_total)*100,2) else null end
    where id=p_attempt;
  return jsonb_build_object('status',v_status,'objective_correct',v_correct,'objective_total',v_total,
    'objective_percent',case when v_total>0 then round((v_correct::numeric/v_total)*100,2) else null end);
end;
$$;
revoke all on function public.finish_full_exam(uuid) from public, anon;
grant execute on function public.finish_full_exam(uuid) to authenticated;
