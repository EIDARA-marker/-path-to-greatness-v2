-- QuestHubE PRO system adapted from Battle Lab.
-- Safe to apply once: all objects use IF NOT EXISTS / CREATE OR REPLACE.

create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','admin','moderator','super_admin')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro')),
  expires_at timestamptz,
  granted_by uuid references auth.users(id) on delete set null,
  note text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.app_settings enable row level security;

insert into public.app_settings(key,value) values
 ('pro_trial', '{"days":3}'::jsonb),
 ('pro_plans', '{"currency":"USD","plans":[{"id":"w2","title":"2 hafta","days":14,"price":1},{"id":"m1","title":"1 oy","days":30,"price":2}],"contact":""}'::jsonb),
 ('ai_limits', '{"free":{"daily":5,"monthly":60},"pro":{"daily":60,"monthly":1500}}'::jsonb)
on conflict (key) do nothing;

create or replace function public.has_role(_user_id uuid, _role text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id=_user_id and role=_role)
      or (_role in ('admin','super_admin') and exists(select 1 from public.admin_users where user_id=_user_id) and _role='admin');
$$;
revoke all on function public.has_role(uuid,text) from public, anon;
grant execute on function public.has_role(uuid,text) to authenticated;

create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.admin_users where user_id=_user_id)
      or exists(select 1 from public.user_roles where user_id=_user_id and role in ('admin','super_admin'));
$$;
revoke all on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin(_user_id)
      or exists(select 1 from public.user_roles where user_id=_user_id and role='moderator');
$$;
revoke all on function public.is_staff(uuid) from public, anon;
grant execute on function public.is_staff(uuid) to authenticated;

create or replace function public.is_pro(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id=_user_id and role='super_admin')
      or exists(select 1 from public.admin_users where user_id=_user_id)
      or exists(select 1 from public.subscriptions where user_id=_user_id and plan='pro' and (expires_at is null or expires_at > now()));
$$;
revoke all on function public.is_pro(uuid) from public, anon;
grant execute on function public.is_pro(uuid) to authenticated;

create or replace function public.pro_users(_ids uuid[])
returns setof uuid language sql stable security definer set search_path = public as $$
  select u from unnest(_ids) as u where public.is_pro(u);
$$;
revoke all on function public.pro_users(uuid[]) from public, anon;
grant execute on function public.pro_users(uuid[]) to authenticated;

create or replace function public.current_user_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_admin((select auth.uid())),false)
      or coalesce(public.is_admin((select auth.uid())),false);
$$;
revoke all on function public.current_user_is_admin() from public, anon;
grant execute on function public.current_user_is_admin() to authenticated;

-- Only the verified owner account can bootstrap the first Super Admin.
create or replace function public.bootstrap_super_admin()
returns boolean language plpgsql security definer set search_path = public as $$
declare verified_email text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(u.email) into verified_email from auth.users u
    where u.id=auth.uid() and u.email_confirmed_at is not null;
  if verified_email is distinct from 'akromnormamatov77@gmail.com' then
    raise exception 'This account is not eligible for Super Admin bootstrap';
  end if;
  insert into public.admin_users(user_id) values(auth.uid()) on conflict(user_id) do nothing;
  insert into public.user_roles(user_id,role) values(auth.uid(),'super_admin') on conflict do nothing;
  insert into public.subscriptions(user_id,plan,expires_at,note)
    values(auth.uid(),'pro',null,'Super Admin: doimiy PRO')
    on conflict(user_id) do update set plan='pro',expires_at=null,note='Super Admin: doimiy PRO',updated_at=now();
  return true;
end; $$;
revoke all on function public.bootstrap_super_admin() from public, anon;
grant execute on function public.bootstrap_super_admin() to authenticated;

-- Trial grant runs independently of the existing profile/statistics signup trigger.
create or replace function public.grant_new_user_pro_trial()
returns trigger language plpgsql security definer set search_path = public as $$
declare trial_days integer := 3;
begin
  select coalesce((value->>'days')::integer,3) into trial_days
    from public.app_settings where key='pro_trial';
  trial_days := greatest(0,least(coalesce(trial_days,3),365));
  insert into public.user_roles(user_id,role) values(new.id,'user') on conflict do nothing;
  insert into public.subscriptions(user_id,plan,expires_at,note)
    values(new.id,case when trial_days>0 then 'pro' else 'free' end,
      case when trial_days>0 then now()+make_interval(days=>trial_days) else null end,
      case when trial_days>0 then 'Yangi foydalanuvchi: bepul PRO sinov' else 'Free account' end)
    on conflict(user_id) do nothing;
  return new;
end; $$;
revoke all on function public.grant_new_user_pro_trial() from public, anon;
drop trigger if exists on_auth_user_created_pro_trial on auth.users;
create trigger on_auth_user_created_pro_trial after insert on auth.users
for each row execute function public.grant_new_user_pro_trial();

-- Users can read their own subscription; admins manage all subscriptions and settings.
drop policy if exists "subscription_owner_read" on public.subscriptions;
create policy "subscription_owner_read" on public.subscriptions
  for select to authenticated using (user_id=(select auth.uid()) or public.is_admin((select auth.uid())));
drop policy if exists "subscription_admin_manage" on public.subscriptions;
create policy "subscription_admin_manage" on public.subscriptions
  for all to authenticated using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));

drop policy if exists "settings_admin_manage" on public.app_settings;
create policy "settings_admin_manage" on public.app_settings
  for all to authenticated using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));

drop policy if exists "settings_signed_in_read" on public.app_settings;
create policy "settings_signed_in_read" on public.app_settings
  for select to authenticated using (key in ('pro_trial','pro_plans','ai_limits'));

drop policy if exists "roles_owner_or_admin_read" on public.user_roles;
create policy "roles_owner_or_admin_read" on public.user_roles
  for select to authenticated using (user_id=(select auth.uid()) or public.is_admin((select auth.uid())));
drop policy if exists "roles_super_admin_manage" on public.user_roles;
create policy "roles_super_admin_manage" on public.user_roles
  for all to authenticated using (public.has_role((select auth.uid()),'super_admin'))
  with check (public.has_role((select auth.uid()),'super_admin'));

grant select on public.subscriptions, public.user_roles, public.app_settings to authenticated;
grant insert, update, delete on public.subscriptions, public.user_roles, public.app_settings to authenticated;
