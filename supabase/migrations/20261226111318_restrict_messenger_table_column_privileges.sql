-- Messages: clients may create and edit message content, but not identities or timestamps.
revoke insert,update,delete on table public.messages from public,anon,authenticated;
grant insert(conversation_id,sender_id,body,message_type,reply_to_id) on table public.messages to authenticated;
grant update(body,edited_at,deleted_at) on table public.messages to authenticated;

-- Attachments and read receipts are insert-only from the client.
revoke insert,update,delete on table public.message_attachments from public,anon,authenticated;
grant insert(message_id,storage_path,file_name,mime_type,file_size) on table public.message_attachments to authenticated;

revoke insert,update,delete on table public.message_reads from public,anon,authenticated;
grant insert(message_id,user_id) on table public.message_reads to authenticated;

-- Reactions are insert/delete only; duplicate reactions are ignored by the client.
revoke insert,update,delete on table public.message_reactions from public,anon,authenticated;
grant insert(message_id,user_id,reaction) on table public.message_reactions to authenticated;
grant delete on table public.message_reactions to authenticated;
drop policy if exists "Users manage own reactions_update" on public.message_reactions;

-- Call state changes must go through the guarded SECURITY DEFINER RPCs.
revoke insert,update,delete on table public.call_sessions from public,anon,authenticated;
grant insert(conversation_id,initiated_by,call_type) on table public.call_sessions to authenticated;
drop policy if exists "Caller update calls" on public.call_sessions;

revoke insert,update,delete on table public.call_signals from public,anon,authenticated;
grant insert(call_id,sender_id,recipient_id,signal_type,payload) on table public.call_signals to authenticated;

-- Pin writes must go through messenger_toggle_pin, which checks both membership and admin role.
revoke insert,update,delete on table public.message_pins from public,anon,authenticated;

-- Channel/group admins may edit metadata, not identity or creation timestamps.
revoke update on table public.messenger_channels from public,anon,authenticated;
grant update(name,description,is_public,avatar_path) on table public.messenger_channels to authenticated;

revoke update on table public.messenger_groups from public,anon,authenticated;
grant update(name,description,avatar_path) on table public.messenger_groups to authenticated;