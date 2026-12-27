REVOKE INSERT, UPDATE ON TABLE public.user_preferences FROM authenticated;
REVOKE INSERT (telegram_chat_id, telegram_last_sent) ON TABLE public.user_preferences FROM authenticated;
REVOKE UPDATE (telegram_chat_id, telegram_last_sent) ON TABLE public.user_preferences FROM authenticated;
GRANT INSERT (user_id, reminder_enabled, reminder_time, telegram_username, reminder_tz_offset)
  ON TABLE public.user_preferences TO authenticated;
GRANT UPDATE (reminder_enabled, reminder_time, telegram_username, reminder_tz_offset)
  ON TABLE public.user_preferences TO authenticated;
