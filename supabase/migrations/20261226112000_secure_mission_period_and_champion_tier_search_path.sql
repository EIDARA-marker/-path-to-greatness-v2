CREATE OR REPLACE FUNCTION public._mission_period_key(p_type text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case
    when p_type = 'daily' then pg_catalog.to_char(current_date, 'YYYY-MM-DD')
    when p_type = 'weekly' then pg_catalog.to_char(pg_catalog.now(), 'IYYY-IW')
    else 'all'
  end;
$function$


CREATE OR REPLACE FUNCTION public.champion_tier(p_rank bigint)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when p_rank = 1 then pg_catalog.jsonb_build_object('code','grand','title','Grand Champion','label','Grand Champion','reward_qc',5000,'reward_dc',1000,'item','champion-aura-grand')
    when p_rank between 2 and 3 then pg_catalog.jsonb_build_object('code','elite','title','Elite Champion','label','Elite Champion','reward_qc',3000,'reward_dc',600,'item','champion-frame-elite')
    when p_rank between 4 and 10 then pg_catalog.jsonb_build_object('code','master','title','Master','label','Master','reward_qc',2000,'reward_dc',400,'item','champion-badge-master')
    when p_rank between 11 and 50 then pg_catalog.jsonb_build_object('code','expert','title','Expert','label','Expert','reward_qc',1000,'reward_dc',200,'item','champion-badge-expert')
    when p_rank between 51 and 100 then pg_catalog.jsonb_build_object('code','rising','title','Rising Star','label','Rising Star','reward_qc',500,'reward_dc',100,'item','champion-badge-rising')
    else null
  end;
$function$
