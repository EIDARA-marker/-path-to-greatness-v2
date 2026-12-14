-- QC and DC are separate, non-convertible currencies.
-- Remove the legacy conversion RPC so it cannot be called directly by clients.
drop function if exists public.shop_exchange_qc_for_dc(bigint);
