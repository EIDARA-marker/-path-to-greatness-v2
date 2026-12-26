-- ptg_grant is an internal privileged helper. It has no caller identity checks,
-- so it must never be exposed as a client-callable RPC.
revoke all on function public.ptg_grant(uuid,bigint,bigint,text)
from public, anon, authenticated;
