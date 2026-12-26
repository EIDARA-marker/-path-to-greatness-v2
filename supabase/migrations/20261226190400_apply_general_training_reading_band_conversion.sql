do $migration$
declare
  v_definition text;
  v_old text := $old$    v_reading_score:=case
      when v_reading_correct>=39 then 9 when v_reading_correct>=37 then 8.5
      when v_reading_correct>=35 then 8 when v_reading_correct>=33 then 7.5
      when v_reading_correct>=30 then 7 when v_reading_correct>=27 then 6.5
      when v_reading_correct>=23 then 6 when v_reading_correct>=19 then 5.5
      when v_reading_correct>=15 then 5 when v_reading_correct>=13 then 4.5
      when v_reading_correct>=10 then 4 when v_reading_correct>=8 then 3.5
      when v_reading_correct>=6 then 3 when v_reading_correct>=4 then 2.5 else 2 end;$old$;
  v_new text := $new$    v_reading_score:=case
      when v_session.ielts_module='GENERAL_TRAINING' then
        case
          when v_reading_correct>=40 then 9
          when v_reading_correct>=39 then 8.5
          when v_reading_correct>=37 then 8
          when v_reading_correct>=36 then 7.5
          when v_reading_correct>=34 then 7
          when v_reading_correct>=32 then 6.5
          when v_reading_correct>=30 then 6
          when v_reading_correct>=27 then 5.5
          when v_reading_correct>=23 then 5
          when v_reading_correct>=19 then 4.5
          when v_reading_correct>=15 then 4
          when v_reading_correct>=12 then 3.5
          when v_reading_correct>=9 then 3
          when v_reading_correct>=6 then 2.5
          when v_reading_correct>=4 then 2
          when v_reading_correct>=2 then 1.5
          when v_reading_correct>=1 then 1
          else 0
        end
      else
        case
          when v_reading_correct>=39 then 9 when v_reading_correct>=37 then 8.5
          when v_reading_correct>=35 then 8 when v_reading_correct>=33 then 7.5
          when v_reading_correct>=30 then 7 when v_reading_correct>=27 then 6.5
          when v_reading_correct>=23 then 6 when v_reading_correct>=19 then 5.5
          when v_reading_correct>=15 then 5 when v_reading_correct>=13 then 4.5
          when v_reading_correct>=10 then 4 when v_reading_correct>=8 then 3.5
          when v_reading_correct>=6 then 3 when v_reading_correct>=4 then 2.5 else 2
        end
    end;$new$;
begin
  select pg_get_functiondef('public.finish_full_exam(uuid)'::regprocedure) into v_definition;
  if position(v_old in v_definition)=0 then
    raise exception 'EXPECTED_IELTS_READING_SCORING_BLOCK_NOT_FOUND';
  end if;
  v_definition:=replace(v_definition,v_old,v_new);
  execute v_definition;
end;
$migration$;