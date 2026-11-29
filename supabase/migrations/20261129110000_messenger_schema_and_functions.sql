-- Messenger schema: chats, messages, media, stories, channels, reactions, read receipts.
create table if not exists public.conversations(
 id uuid primary key default gen_random_uuid(),
 type text not null check(type in ('direct','group','channel')),
 title text,
 last_message_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.conversation_members(
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check(role in ('member','moderator','admin')),
 archived boolean not null default false,
 last_read_at timestamptz,
 joined_at timestamptz not null default now(),
 primary key(conversation_id,user_id)
);
create table if not exists public.messages(
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null default '',
 message_type text not null default 'text' check(message_type in ('text','image','video','voice','file')),
 reply_to_id uuid references public.messages(id) on delete set null,
 created_at timestamptz not null default now(),
 edited_at timestamptz,
 deleted_at timestamptz
);
create table if not exists public.message_attachments(
 id uuid primary key default gen_random_uuid(),
 message_id uuid not null unique references public.messages(id) on delete cascade,
 storage_path text not null,
 file_name text not null,
 mime_type text not null default 'application/octet-stream',
 file_size bigint not null default 0 check(file_size>=0),
 created_at timestamptz not null default now()
);
create table if not exists public.message_pins(
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 message_id uuid not null references public.messages(id) on delete cascade,
 pinned_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(conversation_id,message_id)
);
create table if not exists public.message_reads(
 message_id uuid not null references public.messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 read_at timestamptz not null default now(),
 primary key(message_id,user_id)
);
create table if not exists public.messenger_channels(
 conversation_id uuid primary key references public.conversations(id) on delete cascade,
 name text not null,
 description text not null default '',
 is_public boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.channel_posts(
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 message_id uuid not null unique references public.messages(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists public.stories(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 media_path text not null,
 media_type text not null check(media_type in ('image','video')),
 caption text not null default '',
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '24 hours'
);
create table if not exists public.story_views(
 story_id uuid not null references public.stories(id) on delete cascade,
 viewer_id uuid not null references auth.users(id) on delete cascade,
 viewed_at timestamptz not null default now(),
 primary key(story_id,viewer_id)
);
create table if not exists public.message_reactions(
 message_id uuid not null references public.messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 reaction text not null check(reaction in ('👍','❤️','😂','😮','😢','🔥','👏')),
 created_at timestamptz not null default now(),
 primary key(message_id,user_id,reaction)
);
create table if not exists public.user_blocks(
 blocker_id uuid not null references auth.users(id) on delete cascade,
 blocked_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(blocker_id,blocked_id),
 check(blocker_id<>blocked_id)
);
create table if not exists public.user_reports(
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null references auth.users(id) on delete cascade,
 reported_user_id uuid references auth.users(id) on delete set null,
 conversation_id uuid references public.conversations(id) on delete set null,
 reason text not null,
 created_at timestamptz not null default now()
);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id,created_at desc);
create index if not exists stories_expiry_idx on public.stories(expires_at);
create index if not exists conversation_members_user_idx on public.conversation_members(user_id,archived);
create or replace function private.messenger_is_member(p_conversation uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.conversation_members cm where cm.conversation_id=p_conversation and cm.user_id=auth.uid()); $$;
create or replace function private.messenger_is_manager(p_conversation uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.conversation_members cm where cm.conversation_id=p_conversation and cm.user_id=auth.uid() and cm.role in ('admin','moderator')); $$;
create or replace function public.messenger_touch_conversation()
returns trigger language plpgsql security definer set search_path=''
as $$ begin update public.conversations set last_message_at=new.created_at where id=new.conversation_id; return new; end; $$;
drop trigger if exists messenger_touch_on_message on public.messages;
create trigger messenger_touch_on_message after insert on public.messages for each row execute function public.messenger_touch_conversation();
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;
alter table public.message_pins enable row level security;
alter table public.message_reads enable row level security;
alter table public.messenger_channels enable row level security;
alter table public.channel_posts enable row level security;
alter table public.stories enable row level security;
alter table public.story_views enable row level security;
alter table public.message_reactions enable row level security;
alter table public.user_blocks enable row level security;
alter table public.user_reports enable row level security;
drop policy if exists messenger_conversation_select on public.conversations;
create policy messenger_conversation_select on public.conversations for select to authenticated using(private.messenger_is_member(id) or (type='channel' and exists(select 1 from public.messenger_channels c where c.conversation_id=id and c.is_public)));
drop policy if exists messenger_member_select on public.conversation_members;
create policy messenger_member_select on public.conversation_members for select to authenticated using(private.messenger_is_member(conversation_id));
drop policy if exists messenger_member_insert_self on public.conversation_members;
create policy messenger_member_insert_self on public.conversation_members for insert to authenticated with check(user_id=auth.uid() and role='member');
drop policy if exists messenger_member_update_manager on public.conversation_members;
create policy messenger_member_update_manager on public.conversation_members for update to authenticated using(private.messenger_is_manager(conversation_id)) with check(private.messenger_is_manager(conversation_id));
drop policy if exists messenger_message_select on public.messages;
create policy messenger_message_select on public.messages for select to authenticated using(private.messenger_is_member(conversation_id));
drop policy if exists messenger_message_insert on public.messages;
create policy messenger_message_insert on public.messages for insert to authenticated with check(sender_id=auth.uid() and private.messenger_is_member(conversation_id) and (not exists(select 1 from public.messenger_channels c where c.conversation_id=messages.conversation_id) or private.messenger_is_manager(conversation_id)));
drop policy if exists messenger_message_update on public.messages;
create policy messenger_message_update on public.messages for update to authenticated using(sender_id=auth.uid() and private.messenger_is_member(conversation_id)) with check(sender_id=auth.uid() and private.messenger_is_member(conversation_id));
drop policy if exists messenger_message_delete on public.messages;
create policy messenger_message_delete on public.messages for delete to authenticated using(sender_id=auth.uid() or private.messenger_is_manager(conversation_id));
drop policy if exists messenger_attachment_access on public.message_attachments;
create policy messenger_attachment_access on public.message_attachments for all to authenticated using(exists(select 1 from public.messages m where m.id=message_id and private.messenger_is_member(m.conversation_id))) with check(exists(select 1 from public.messages m where m.id=message_id and private.messenger_is_member(m.conversation_id)));
drop policy if exists messenger_pin_access on public.message_pins;
create policy messenger_pin_access on public.message_pins for select to authenticated using(private.messenger_is_member(conversation_id));
drop policy if exists messenger_pin_manage on public.message_pins;
create policy messenger_pin_manage on public.message_pins for all to authenticated using(private.messenger_is_manager(conversation_id)) with check(private.messenger_is_manager(conversation_id));
drop policy if exists messenger_read_access on public.message_reads;
create policy messenger_read_access on public.message_reads for all to authenticated using(user_id=auth.uid() or exists(select 1 from public.messages m where m.id=message_id and private.messenger_is_member(m.conversation_id))) with check(user_id=auth.uid());
drop policy if exists messenger_channels_select on public.messenger_channels;
create policy messenger_channels_select on public.messenger_channels for select to authenticated using(is_public or private.messenger_is_member(conversation_id));
drop policy if exists messenger_channel_manage on public.messenger_channels;
create policy messenger_channel_manage on public.messenger_channels for all to authenticated using(private.messenger_is_manager(conversation_id)) with check(private.messenger_is_manager(conversation_id));
drop policy if exists messenger_posts_access on public.channel_posts;
create policy messenger_posts_access on public.channel_posts for select to authenticated using(private.messenger_is_member(conversation_id));
drop policy if exists messenger_posts_insert on public.channel_posts;
create policy messenger_posts_insert on public.channel_posts for insert to authenticated with check(private.messenger_is_manager(conversation_id));
drop policy if exists messenger_stories_read on public.stories;
create policy messenger_stories_read on public.stories for select to authenticated using(expires_at>now());
drop policy if exists messenger_stories_create on public.stories;
create policy messenger_stories_create on public.stories for insert to authenticated with check(user_id=auth.uid());
drop policy if exists messenger_stories_delete on public.stories;
create policy messenger_stories_delete on public.stories for delete to authenticated using(user_id=auth.uid());
drop policy if exists messenger_story_views on public.story_views;
create policy messenger_story_views on public.story_views for select to authenticated using(viewer_id=auth.uid() or exists(select 1 from public.stories s where s.id=story_id and s.user_id=auth.uid()));
drop policy if exists messenger_story_view_insert on public.story_views;
create policy messenger_story_view_insert on public.story_views for insert to authenticated with check(viewer_id=auth.uid());
drop policy if exists messenger_reactions_access on public.message_reactions;
create policy messenger_reactions_access on public.message_reactions for all to authenticated using(exists(select 1 from public.messages m where m.id=message_id and private.messenger_is_member(m.conversation_id))) with check(user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_id and private.messenger_is_member(m.conversation_id)));
drop policy if exists messenger_blocks_access on public.user_blocks;
create policy messenger_blocks_access on public.user_blocks for all to authenticated using(blocker_id=auth.uid()) with check(blocker_id=auth.uid());
drop policy if exists messenger_reports_insert on public.user_reports;
create policy messenger_reports_insert on public.user_reports for insert to authenticated with check(reporter_id=auth.uid());
drop policy if exists messenger_reports_admin on public.user_reports;
create policy messenger_reports_admin on public.user_reports for select to authenticated using(public.current_user_is_admin());
grant usage on schema private to authenticated;
revoke all on function private.messenger_is_member(uuid) from public,anon;
revoke all on function private.messenger_is_manager(uuid) from public,anon;
grant execute on function private.messenger_is_member(uuid) to authenticated;
grant execute on function private.messenger_is_manager(uuid) to authenticated;
create or replace function public.messenger_create_direct_chat(p_other_user uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare existing_id uuid; new_id uuid;
begin
 if auth.uid() is null or p_other_user=auth.uid() then raise exception 'Invalid user'; end if;
 if not exists(select 1 from public.profiles where id=p_other_user) then raise exception 'User not found'; end if;
 if exists(select 1 from public.user_blocks where blocker_id=auth.uid() and blocked_id=p_other_user) or exists(select 1 from public.user_blocks where blocker_id=p_other_user and blocked_id=auth.uid()) then raise exception 'Chat blocked'; end if;
 select c.id into existing_id from public.conversations c where c.type='direct' and exists(select 1 from public.conversation_members cm where cm.conversation_id=c.id and cm.user_id=auth.uid()) and exists(select 1 from public.conversation_members cm where cm.conversation_id=c.id and cm.user_id=p_other_user) limit 1;
 if existing_id is not null then return existing_id; end if;
 insert into public.conversations(type) values('direct') returning id into new_id;
 insert into public.conversation_members(conversation_id,user_id,role) values(new_id,auth.uid(),'admin'),(new_id,p_other_user,'member');
 return new_id;
end; $$;
create or replace function public.messenger_create_group(p_name text,p_description text,p_member_ids uuid[] default '{}')
returns uuid language plpgsql security definer set search_path=''
as $$
declare cid uuid;
begin
 if auth.uid() is null or length(trim(coalesce(p_name,'')))=0 then raise exception 'Group name required'; end if;
 insert into public.conversations(type,title) values('group',trim(p_name)) returning id into cid;
 insert into public.conversation_members(conversation_id,user_id,role) values(cid,auth.uid(),'admin');
 insert into public.conversation_members(conversation_id,user_id,role) select cid,x,'member' from unnest(coalesce(p_member_ids,'{}')) x where x<>auth.uid() on conflict do nothing;
 return cid;
end; $$;
create or replace function public.messenger_create_channel(p_name text,p_description text,p_is_public boolean default true)
returns uuid language plpgsql security definer set search_path=''
as $$
declare cid uuid;
begin
 if auth.uid() is null or length(trim(coalesce(p_name,'')))=0 then raise exception 'Channel name required'; end if;
 insert into public.conversations(type,title) values('channel',trim(p_name)) returning id into cid;
 insert into public.conversation_members(conversation_id,user_id,role) values(cid,auth.uid(),'admin');
 insert into public.messenger_channels(conversation_id,name,description,is_public) values(cid,trim(p_name),coalesce(p_description,''),coalesce(p_is_public,true));
 return cid;
end; $$;
create or replace function public.messenger_join_public_channel(p_conversation uuid)
returns boolean language plpgsql security definer set search_path=''
as $$ begin
 if auth.uid() is null or not exists(select 1 from public.messenger_channels c where c.conversation_id=p_conversation and c.is_public) then raise exception 'Channel unavailable'; end if;
 insert into public.conversation_members(conversation_id,user_id,role) values(p_conversation,auth.uid(),'member') on conflict do nothing;
 return true; end; $$;
create or replace function public.messenger_manage_member(p_conversation uuid,p_user uuid,p_action text,p_role text default 'member')
returns boolean language plpgsql security definer set search_path=''
as $$ begin
 if not private.messenger_is_manager(p_conversation) then raise exception 'Not authorized'; end if;
 if p_action='remove' or p_action='leave' then
  if p_action='leave' and p_user<>auth.uid() then raise exception 'Can only leave as yourself'; end if;
  delete from public.conversation_members where conversation_id=p_conversation and user_id=p_user;
 elsif p_action='role' then
  if p_role not in ('member','moderator','admin') then raise exception 'Invalid role'; end if;
  update public.conversation_members set role=p_role where conversation_id=p_conversation and user_id=p_user;
 else raise exception 'Invalid action'; end if;
 return true; end; $$;
create or replace function public.messenger_toggle_pin(p_conversation uuid,p_message uuid,p_pin boolean)
returns boolean language plpgsql security definer set search_path=''
as $$ begin
 if not private.messenger_is_manager(p_conversation) then raise exception 'Only admins/moderators can pin'; end if;
 if p_pin then insert into public.message_pins(conversation_id,message_id,pinned_by) values(p_conversation,p_message,auth.uid()) on conflict do nothing;
 else delete from public.message_pins where conversation_id=p_conversation and message_id=p_message; end if;
 return true; end; $$;
create or replace function public.messenger_increment_story_view(p_story uuid)
returns boolean language plpgsql security definer set search_path=''
as $$ begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 insert into public.story_views(story_id,viewer_id) values(p_story,auth.uid()) on conflict(story_id,viewer_id) do update set viewed_at=now();
 return true; end; $$;
revoke all on function public.messenger_create_direct_chat(uuid) from public,anon;
revoke all on function public.messenger_create_group(text,text,uuid[]) from public,anon;
revoke all on function public.messenger_create_channel(text,text,boolean) from public,anon;
revoke all on function public.messenger_join_public_channel(uuid) from public,anon;
revoke all on function public.messenger_manage_member(uuid,uuid,text,text) from public,anon;
revoke all on function public.messenger_toggle_pin(uuid,uuid,boolean) from public,anon;
revoke all on function public.messenger_increment_story_view(uuid) from public,anon;
grant execute on function public.messenger_create_direct_chat(uuid) to authenticated;
grant execute on function public.messenger_create_group(text,text,uuid[]) to authenticated;
grant execute on function public.messenger_create_channel(text,text,boolean) to authenticated;
grant execute on function public.messenger_join_public_channel(uuid) to authenticated;
grant execute on function public.messenger_manage_member(uuid,uuid,text,text) to authenticated;
grant execute on function public.messenger_toggle_pin(uuid,uuid,boolean) to authenticated;
grant execute on function public.messenger_increment_story_view(uuid) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('messenger-media','messenger-media',false,52428800,array['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm','audio/mpeg','audio/ogg','audio/webm','application/pdf','text/plain']) on conflict(id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('messenger-stories','messenger-stories',false,157286400,array['image/jpeg','image/png','image/webp','video/mp4','video/webm']) on conflict(id) do nothing;
drop policy if exists messenger_media_member_access on storage.objects;
create policy messenger_media_member_access on storage.objects for select to authenticated using(bucket_id='messenger-media' and private.messenger_is_member((split_part(name,'/',1))::uuid));
drop policy if exists messenger_media_upload_member on storage.objects;
create policy messenger_media_upload_member on storage.objects for insert to authenticated with check(bucket_id='messenger-media' and (split_part(name,'/',2))=auth.uid()::text and private.messenger_is_member((split_part(name,'/',1))::uuid));
drop policy if exists messenger_media_delete_owner on storage.objects;
create policy messenger_media_delete_owner on storage.objects for delete to authenticated using(bucket_id='messenger-media' and (split_part(name,'/',2))=auth.uid()::text);
drop policy if exists messenger_story_read on storage.objects;
create policy messenger_story_read on storage.objects for select to authenticated using(bucket_id='messenger-stories');
drop policy if exists messenger_story_upload_owner on storage.objects;
create policy messenger_story_upload_owner on storage.objects for insert to authenticated with check(bucket_id='messenger-stories' and (split_part(name,'/',1))=auth.uid()::text);
drop policy if exists messenger_story_delete_owner on storage.objects;
create policy messenger_story_delete_owner on storage.objects for delete to authenticated using(bucket_id='messenger-stories' and (split_part(name,'/',1))=auth.uid()::text);

-- Explicit grants for API roles on the newly created objects.
grant select,insert,update,delete on public.conversations,public.conversation_members,public.messages,public.message_attachments,public.message_pins,public.message_reads,public.messenger_channels,public.channel_posts,public.stories,public.story_views,public.message_reactions,public.user_blocks,public.user_reports to authenticated;
grant usage,select on all sequences in schema public to authenticated;
-- Enable live message/read/reaction events where the Supabase Realtime publication exists.
do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.message_reads; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.message_attachments; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.message_reactions; exception when duplicate_object then null; end;
 end if;
end $$;
