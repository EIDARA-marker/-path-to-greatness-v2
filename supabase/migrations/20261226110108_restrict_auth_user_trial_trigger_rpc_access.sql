create or replace function public.grant_new_user_pro_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  trial_days integer := 3;
begin
  select coalesce((value->>'days')::integer,3)
    into trial_days
    from public.app_settings
    where key='pro_trial';
  trial_days := greatest(0,least(coalesce(trial_days,3),365));
  insert into public.user_roles(user_id,role)
    values(new.id,'user')
    on conflict do nothing;
  insert into public.subscriptions(user_id,plan,expires_at,note)
    values(
      new.id,
      case when trial_days>0 then 'pro' else 'free' end,
      case when trial_days>0 then now()+make_interval(days=>trial_days) else null end,
      case when trial_days>0 then 'Yangi foydalanuvchi: bepul PRO sinov' else 'Free account' end
    )
    on conflict(user_id) do nothing;
  return new;
end;
$function$;

revoke all on function public.grant_new_user_pro_trial() from public,anon,authenticated;
grant execute on function public.grant_new_user_pro_trial() to service_role;