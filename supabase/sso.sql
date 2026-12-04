-- Run once in the musical Supabase SQL editor (after schema.sql).
-- Single-use record for portal SSO tokens. Only the service role touches it.
create table if not exists public.musical_sso_used (
  jti text primary key,
  used_at timestamptz not null default now()
);
alter table public.musical_sso_used enable row level security;
revoke all on public.musical_sso_used from anon, authenticated;
