REVOKE EXECUTE ON FUNCTION public.ad_watch_record(integer, integer, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.xp_award(bigint, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.pro_users(uuid[]) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.player_levels(uuid[]) FROM authenticated;
