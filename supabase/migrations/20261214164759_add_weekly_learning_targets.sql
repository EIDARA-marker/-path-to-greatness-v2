alter table public.user_study_goals
  add column if not exists weekly_minutes integer not null default 600;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.user_study_goals'::regclass
      and conname = 'user_study_goals_weekly_minutes_check'
  ) then
    alter table public.user_study_goals
      add constraint user_study_goals_weekly_minutes_check
      check (weekly_minutes between 600 and 1200);
  end if;
end
$$;

comment on column public.user_study_goals.weekly_minutes is
  'Minimum evidence-backed weekly learning target in minutes; 600 minutes equals 10 hours.';
