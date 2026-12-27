DROP POLICY IF EXISTS "Users create own mission progress" ON public.user_missions;
DROP POLICY IF EXISTS "Users update own mission progress" ON public.user_missions;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_missions FROM authenticated;

DROP POLICY IF EXISTS "Users manage own daily checkins" ON public.user_daily_checkins;
CREATE POLICY "Users read own daily checkins"
  ON public.user_daily_checkins FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_daily_checkins FROM authenticated;

DROP POLICY IF EXISTS "Users manage own item stats" ON public.user_item_stats;
CREATE POLICY "Users read own item stats"
  ON public.user_item_stats FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_item_stats FROM authenticated;

DROP POLICY IF EXISTS "exam_attempts_insert_own" ON public.exam_attempts;
DROP POLICY IF EXISTS "exam_attempts_update_own" ON public.exam_attempts;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.exam_attempts FROM authenticated;

REVOKE UPDATE (telegram_chat_id, telegram_last_sent)
  ON TABLE public.user_preferences FROM authenticated;
