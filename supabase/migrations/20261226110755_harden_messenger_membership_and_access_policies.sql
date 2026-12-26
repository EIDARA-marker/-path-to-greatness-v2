CREATE OR REPLACE FUNCTION public.messenger_add_member(p_conversation uuid, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_type text;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 select type into v_type from public.conversations where id=p_conversation;
 if v_type not in ('group','channel') then raise exception 'Members can only be added to groups and channels'; end if;
 if not public.messenger_is_admin(p_conversation,auth.uid()) then raise exception 'Not allowed'; end if;
 if not exists(select 1 from public.profiles where id=p_user) then raise exception 'User not found'; end if;
 if exists(select 1 from public.user_blocks where (blocker_id=auth.uid() and blocked_id=p_user) or (blocker_id=p_user and blocked_id=auth.uid())) then raise exception 'User is blocked'; end if;
 insert into public.conversation_members(conversation_id,user_id) values(p_conversation,p_user) on conflict do nothing;
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_answer_call(p_call uuid, p_accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_conversation uuid;
begin
 select conversation_id into v_conversation from public.call_sessions where id=p_call and status='ringing' for update;
 if auth.uid() is null or v_conversation is null or not public.messenger_can_interact(v_conversation,auth.uid()) then raise exception 'Call not found'; end if;
 if p_accept then update public.call_sessions set status='active' where id=p_call;
 else update public.call_sessions set status='declined',ended_at=now() where id=p_call; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_can_interact(p_conversation uuid, p_user uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select p_user is not distinct from auth.uid() and public.messenger_is_member(p_conversation,p_user)
 and (
  (select c.type from public.conversations c where c.id=p_conversation) <> 'direct'
  or not exists(
   select 1 from public.user_blocks b
   join public.conversation_members other on other.conversation_id=p_conversation and other.user_id<>p_user
   where (b.blocker_id=p_user and b.blocked_id=other.user_id) or (b.blocker_id=other.user_id and b.blocked_id=p_user)
  )
 )
$function$;

CREATE OR REPLACE FUNCTION public.messenger_create_channel(p_name text, p_description text DEFAULT ''::text, p_is_public boolean DEFAULT true)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_me uuid:=auth.uid();
begin
 if v_me is null or length(trim(coalesce(p_name,''))) not between 1 and 80 or length(coalesce(p_description,''))>500 then raise exception 'Invalid channel name or description'; end if;
 insert into public.conversations(type,title,created_by) values('channel',trim(p_name),v_me) returning id into v_id;
 insert into public.conversation_members(conversation_id,user_id,role) values(v_id,v_me,'owner');
 insert into public.messenger_channels(conversation_id,name,description,is_public) values(v_id,trim(p_name),coalesce(p_description,''),p_is_public);
 return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_create_direct_chat(p_other_user uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_me uuid:=auth.uid();
begin
 if v_me is null or p_other_user is null or p_other_user=v_me then raise exception 'Invalid user'; end if;
 if not exists(select 1 from public.profiles where id=p_other_user) then raise exception 'User not found'; end if;
 if exists(select 1 from public.user_blocks where (blocker_id=v_me and blocked_id=p_other_user) or (blocker_id=p_other_user and blocked_id=v_me)) then raise exception 'Chat is unavailable'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(v_me::text,p_other_user::text)||':'||greatest(v_me::text,p_other_user::text),0));
 select c.id into v_id from public.conversations c
 where c.type='direct'
 and exists(select 1 from public.conversation_members a where a.conversation_id=c.id and a.user_id=v_me)
 and exists(select 1 from public.conversation_members b where b.conversation_id=c.id and b.user_id=p_other_user)
 and (select count(*) from public.conversation_members x where x.conversation_id=c.id)=2
 limit 1;
 if v_id is null then
  insert into public.conversations(type,created_by) values('direct',v_me) returning id into v_id;
  insert into public.conversation_members(conversation_id,user_id,role) values(v_id,v_me,'owner'),(v_id,p_other_user,'member');
 end if;
 return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_create_group(p_name text, p_description text DEFAULT ''::text, p_member_ids uuid[] DEFAULT '{}'::uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_me uuid:=auth.uid(); v_user uuid;
begin
 if v_me is null or length(trim(coalesce(p_name,''))) not between 1 and 80 or length(coalesce(p_description,''))>500 or coalesce(array_length(p_member_ids,1),0)>49 then raise exception 'Invalid group details or too many members'; end if;
 insert into public.conversations(type,title,created_by) values('group',trim(p_name),v_me) returning id into v_id;
 insert into public.conversation_members(conversation_id,user_id,role) values(v_id,v_me,'owner');
 insert into public.messenger_groups(conversation_id,name,description) values(v_id,trim(p_name),coalesce(p_description,''));
 foreach v_user in array coalesce(p_member_ids,'{}'::uuid[]) loop
  if v_user<>v_me and exists(select 1 from public.profiles where id=v_user)
    and not exists(select 1 from public.user_blocks where (blocker_id=v_me and blocked_id=v_user) or (blocker_id=v_user and blocked_id=v_me)) then
   insert into public.conversation_members(conversation_id,user_id) values(v_id,v_user) on conflict do nothing;
  end if;
 end loop;
 return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_end_call(p_call uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_conversation uuid;
begin
 select conversation_id into v_conversation from public.call_sessions where id=p_call for update;
 if auth.uid() is null or v_conversation is null or not public.messenger_is_member(v_conversation,auth.uid()) then raise exception 'Call not found'; end if;
 update public.call_sessions set status='ended',ended_at=now() where id=p_call and status in ('ringing','active');
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_increment_story_view(p_story uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if not exists(select 1 from public.stories where id=p_story and expires_at>now() and user_id<>auth.uid()) then raise exception 'Story unavailable'; end if;
 insert into public.story_views(story_id,viewer_id) values(p_story,auth.uid()) on conflict(story_id,viewer_id) do update set viewed_at=now();
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_is_admin(p_conversation uuid, p_user uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select (p_user is not distinct from auth.uid()) and exists(select 1 from public.conversation_members cm where cm.conversation_id=p_conversation and cm.user_id=p_user and cm.role in ('owner','admin','moderator'))
$function$;

CREATE OR REPLACE FUNCTION public.messenger_is_member(p_conversation uuid, p_user uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select (p_user is not distinct from auth.uid()) and exists(select 1 from public.conversation_members cm where cm.conversation_id=p_conversation and cm.user_id=p_user)
$function$;

CREATE OR REPLACE FUNCTION public.messenger_join_public_channel(p_conversation uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if not exists(select 1 from public.messenger_channels where conversation_id=p_conversation and is_public=true) then raise exception 'Public channel not found'; end if;
 if exists(select 1 from public.user_blocks b join public.conversation_members cm on cm.conversation_id=p_conversation where (b.blocker_id=auth.uid() and b.blocked_id=cm.user_id) or (b.blocker_id=cm.user_id and b.blocked_id=auth.uid())) then raise exception 'Channel unavailable'; end if;
 insert into public.conversation_members(conversation_id,user_id,role) values(p_conversation,auth.uid(),'member') on conflict do nothing;
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_manage_member(p_conversation uuid, p_user uuid, p_action text, p_role text DEFAULT 'member'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_type text; v_actor_role text;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 select type into v_type from public.conversations where id=p_conversation;
 if v_type is null then raise exception 'Conversation not found'; end if;
 select role into v_actor_role from public.conversation_members where conversation_id=p_conversation and user_id=auth.uid();
 if v_actor_role is null then raise exception 'Not a conversation member'; end if;

 if p_action='leave' and p_user=auth.uid() then
  if v_actor_role='owner' and v_type='direct' then
   update public.conversation_members set role='owner'
   where conversation_id=p_conversation and user_id<>auth.uid();
  elsif v_actor_role='owner' then
   raise exception 'Owner must transfer ownership before leaving';
  end if;
  delete from public.conversation_members where conversation_id=p_conversation and user_id=p_user;
  return;
 end if;

 if v_type='direct' then raise exception 'Direct chat members can only leave their own chat'; end if;
 if v_actor_role not in ('owner','admin') then raise exception 'Only owner or admin can manage members'; end if;
 if p_user is null or not exists(select 1 from public.conversation_members where conversation_id=p_conversation and user_id=p_user) then
  raise exception 'Target user is not a conversation member';
 end if;
 if p_user=auth.uid() and p_action='role' then raise exception 'Cannot change own role'; end if;

 if p_action='remove' then
  if exists(select 1 from public.conversation_members where conversation_id=p_conversation and user_id=p_user and role='owner') then raise exception 'Cannot remove owner'; end if;
  delete from public.conversation_members where conversation_id=p_conversation and user_id=p_user;
 elsif p_action='role' then
  if p_role not in ('admin','moderator','member') then raise exception 'Invalid role'; end if;
  if exists(select 1 from public.conversation_members where conversation_id=p_conversation and user_id=p_user and role='owner') then raise exception 'Cannot change owner role'; end if;
  update public.conversation_members set role=p_role where conversation_id=p_conversation and user_id=p_user;
 else
  raise exception 'Unknown action';
 end if;
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_toggle_pin(p_conversation uuid, p_message uuid, p_pin boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.messenger_can_interact(p_conversation,auth.uid()) or not public.messenger_is_admin(p_conversation,auth.uid()) then raise exception 'Only conversation admins can pin messages'; end if;
 if not exists(select 1 from public.messages where id=p_message and conversation_id=p_conversation) then raise exception 'Message not found'; end if;
 if p_pin then insert into public.message_pins(conversation_id,message_id,pinned_by) values(p_conversation,p_message,auth.uid()) on conflict do nothing;
 else delete from public.message_pins where conversation_id=p_conversation and message_id=p_message; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.messenger_touch_conversation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin update public.conversations set last_message_at=new.created_at where id=new.conversation_id; return new; end $function$;


drop policy if exists "Call participants read calls" on public.call_sessions;
create policy "Call participants read calls" on public.call_sessions for select to authenticated using (public.messenger_can_interact(conversation_id,auth.uid()));

drop policy if exists "Caller update calls" on public.call_sessions;
create policy "Caller update calls" on public.call_sessions for update to authenticated
using (initiated_by=auth.uid() and public.messenger_can_interact(conversation_id,auth.uid()))
with check (initiated_by=auth.uid() and public.messenger_can_interact(conversation_id,auth.uid()));

drop policy if exists "Call participants send signals" on public.call_signals;
create policy "Call participants send signals" on public.call_signals for insert to authenticated with check (
 sender_id=auth.uid() and recipient_id<>auth.uid()
 and exists (
  select 1 from public.call_sessions c
  where c.id=call_id and c.status in ('ringing','active')
    and public.messenger_can_interact(c.conversation_id,auth.uid())
    and exists(select 1 from public.conversation_members cm where cm.conversation_id=c.conversation_id and cm.user_id=recipient_id)
 )
);

drop policy if exists "Call participants read signals" on public.call_signals;
create policy "Call participants read signals" on public.call_signals for select to authenticated using (
 (recipient_id=auth.uid() or sender_id=auth.uid())
 and exists(select 1 from public.call_sessions c where c.id=call_id and public.messenger_can_interact(c.conversation_id,auth.uid()))
);

drop policy if exists "Members add attachments" on public.message_attachments;
create policy "Members add attachments" on public.message_attachments for insert to authenticated with check (
 exists(select 1 from public.messages m where m.id=message_id and m.sender_id=auth.uid() and public.messenger_can_interact(m.conversation_id,auth.uid()))
);

drop policy if exists "Users mark own messages read" on public.message_reads;
create policy "Users mark own messages read" on public.message_reads for insert to authenticated with check (
 user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_id and public.messenger_can_interact(m.conversation_id,auth.uid()))
);

drop policy if exists "Members read message receipts" on public.message_reads;
create policy "Members read message receipts" on public.message_reads for select to authenticated using (
 exists(select 1 from public.messages m where m.id=message_id and public.messenger_can_interact(m.conversation_id,auth.uid()))
);

drop policy if exists "Users manage own reactions_insert" on public.message_reactions;
create policy "Users manage own reactions_insert" on public.message_reactions for insert to authenticated with check (
 user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_id and public.messenger_can_interact(m.conversation_id,auth.uid()))
);

drop policy if exists "Users manage own reactions_update" on public.message_reactions;
create policy "Users manage own reactions_update" on public.message_reactions for update to authenticated
using (user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_id and public.messenger_can_interact(m.conversation_id,auth.uid())))
with check (user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_id and public.messenger_can_interact(m.conversation_id,auth.uid())));

drop policy if exists "Users manage own reactions_delete" on public.message_reactions;
create policy "Users manage own reactions_delete" on public.message_reactions for delete to authenticated using (
 user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_id and public.messenger_can_interact(m.conversation_id,auth.uid()))
);

drop policy if exists "Members read reactions" on public.message_reactions;
create policy "Members read reactions" on public.message_reactions for select to authenticated using (
 exists(select 1 from public.messages m where m.id=message_id and public.messenger_can_interact(m.conversation_id,auth.uid()))
);

drop policy if exists "Members read pinned messages" on public.message_pins;
create policy "Members read pinned messages" on public.message_pins for select to authenticated using (public.messenger_can_interact(conversation_id,auth.uid()));

drop policy if exists "Group admins pin messages" on public.message_pins;
create policy "Group admins pin messages" on public.message_pins for insert to authenticated with check (
 public.messenger_can_interact(conversation_id,auth.uid()) and public.messenger_is_admin(conversation_id,auth.uid()) and pinned_by=auth.uid()
);

drop policy if exists "Group admins unpin messages" on public.message_pins;
create policy "Group admins unpin messages" on public.message_pins for delete to authenticated using (
 public.messenger_can_interact(conversation_id,auth.uid()) and public.messenger_is_admin(conversation_id,auth.uid())
);

drop policy if exists "Authors edit own messages" on public.messages;
create policy "Authors edit own messages" on public.messages for update to authenticated
using (sender_id=auth.uid() and public.messenger_can_interact(conversation_id,auth.uid()))
with check (sender_id=auth.uid() and public.messenger_can_interact(conversation_id,auth.uid()));

drop policy if exists "Messenger members can read media" on storage.objects;
create policy "Messenger members can read media" on storage.objects for select to authenticated using (
 bucket_id='messenger-media' and public.messenger_can_interact((storage.foldername(name))[1]::uuid,auth.uid())
);
