-- Only the exact verified owner email can bootstrap the first Super Admin.
create or replace function public.current_user_is_admin()
returns boolean language sql stable security definer set search_path=''
as $$ select coalesce(private.is_admin((select auth.uid())),false); $$;
revoke all on function public.current_user_is_admin() from public,anon;
grant execute on function public.current_user_is_admin() to authenticated;

create or replace function public.bootstrap_super_admin()
returns boolean language plpgsql security definer set search_path=''
as $$
declare verified_email text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select lower(u.email) into verified_email from auth.users u
 where u.id=auth.uid() and u.email_confirmed_at is not null;
 if verified_email is distinct from 'akromnormamatov77@gmail.com' then
  raise exception 'This account is not eligible for Super Admin bootstrap';
 end if;
 insert into public.admin_users(user_id) values(auth.uid()) on conflict(user_id) do nothing;
 return true;
end; $$;
revoke all on function public.bootstrap_super_admin() from public,anon;
grant execute on function public.bootstrap_super_admin() to authenticated;
