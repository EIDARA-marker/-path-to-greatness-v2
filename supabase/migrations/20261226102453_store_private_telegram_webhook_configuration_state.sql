create table if not exists public.telegram_webhook_config (
  id boolean primary key default true check (id=true),
  config_hash text not null,
  configured_at timestamptz not null default now()
);
alter table public.telegram_webhook_config enable row level security;
revoke all on table public.telegram_webhook_config from public,anon,authenticated;
grant select,insert,update,delete on table public.telegram_webhook_config to service_role;