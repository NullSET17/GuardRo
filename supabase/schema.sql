-- OWNER: Person A (Team Lead & Backend Architect).
-- GuardRO × ShopBharat — Two-Layer Supabase Schema, RLS Policies & Storage Bucket Setup.
-- Contract: ARCHITECTURE.md v0.2.0 §3. Safe to re-run (idempotent DDL & policies).

create extension if not exists pgcrypto;

-- ============================================================================
-- LAYER 1: SUPABASE POSTGRES RELATIONAL TABLES
-- ============================================================================

-- 1. users (NEVER deleted on erasure; PII anonymized in place to ANONYMIZED_<n>)
create table if not exists public.users (
  id                   text primary key,
  full_name            text,
  email                text,
  phone                text,
  address              text,
  retention_expires_at timestamptz not null,
  erased_at            timestamptz,
  created_at           timestamptz not null default now()
);

-- 2. orders (ON DELETE RESTRICT enforces non-personal order retention with zero broken FK links)
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  order_code    text not null unique,
  user_id       text not null references public.users(id) on delete restrict,
  product_title text not null,
  amount_inr    integer not null,
  created_at    timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders(user_id);

-- 3. consents (Point-by-point bilingual purpose permissions; no bundled consent)
create table if not exists public.consents (
  id                uuid primary key default gen_random_uuid(),
  user_id           text not null references public.users(id) on delete cascade,
  field_key         text not null,
  purpose_code      text not null,
  plain_title       text not null,
  plain_description text not null,
  hindi_summary     text not null,
  granted           boolean not null default true,
  updated_at        timestamptz not null default now(),
  unique (user_id, purpose_code)
);
create index if not exists consents_user_idx on public.consents(user_id);

-- 4. consent_hash_logs (Append-only tamper-evident SHA-256 chain)
create table if not exists public.consent_hash_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null,
  purpose_code  text not null,
  action        text not null check (action in ('GRANTED', 'WITHDRAWN', 'BLOCKED_ACTION')),
  previous_hash text not null,
  current_hash  text not null,
  created_at    timestamptz not null default now()
);
create index if not exists consent_hash_logs_user_created_idx on public.consent_hash_logs(user_id, created_at);

create or replace function public.guardro_forbid_ledger_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'consent_hash_logs is append-only';
end $$;

drop trigger if exists consent_hash_logs_no_update on public.consent_hash_logs;
create trigger consent_hash_logs_no_update
  before update or delete on public.consent_hash_logs
  for each row execute function public.guardro_forbid_ledger_mutation();

-- 5. erasure_certificates (Signed cryptographic erasure receipts + scope limitation disclosure)
create table if not exists public.erasure_certificates (
  id                      uuid primary key default gen_random_uuid(),
  certificate_code        text not null unique,
  user_id                 text not null,
  trigger_reason          text not null,
  layers_cleared          jsonb not null,
  retained_orders_count   integer not null,
  signature_hash          text not null,
  scope_limitation_notice text not null,
  created_at              timestamptz not null default now()
);
create index if not exists erasure_certificates_user_idx on public.erasure_certificates(user_id);

-- 6. breach_incidents (Scoped bulk-export anomalies & dual plain-language reports)
create table if not exists public.breach_incidents (
  id                     uuid primary key default gen_random_uuid(),
  incident_code          text not null unique,
  severity               text not null check (severity in ('HIGH', 'CRITICAL')),
  anomaly_type           text not null,
  exposed_users_count    integer not null,
  exposed_fields         jsonb not null,
  user_plain_alert       text not null,
  regulator_report_draft text not null,
  created_at             timestamptz not null default now()
);

-- ============================================================================
-- LAYER 2: SECONDARY CACHE & PRIVATE STORAGE BUCKET
-- ============================================================================

-- 7. activity_cache (Secondary telemetry cache; purged during 2-layer erasure)
create table if not exists public.activity_cache (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null,
  event_type text not null,
  payload    jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists activity_cache_user_idx on public.activity_cache(user_id);

-- Private Storage bucket for Layer 2 session/analytics exports & uploaded artifacts
insert into storage.buckets (id, name, public)
values ('user-artifacts', 'user-artifacts', false)
on conflict do nothing;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — ENABLED ON ALL 7 TABLES (AGENTS.md Pillar 3.5)
-- Deny anonymous/client write access by default; server-side service_role has
-- full governance execution. NEVER expose SUPABASE_SERVICE_ROLE_KEY to clients.
-- ============================================================================

alter table public.users                enable row level security;
alter table public.orders               enable row level security;
alter table public.consents             enable row level security;
alter table public.consent_hash_logs    enable row level security;
alter table public.erasure_certificates enable row level security;
alter table public.breach_incidents     enable row level security;
alter table public.activity_cache       enable row level security;

-- Service role full governance access policies (idempotent drop + create)
drop policy if exists "service_role_all_users" on public.users;
create policy "service_role_all_users"
  on public.users for all to service_role using (true) with check (true);

drop policy if exists "service_role_all_orders" on public.orders;
create policy "service_role_all_orders"
  on public.orders for all to service_role using (true) with check (true);

drop policy if exists "service_role_all_consents" on public.consents;
create policy "service_role_all_consents"
  on public.consents for all to service_role using (true) with check (true);

drop policy if exists "service_role_all_consent_hash_logs" on public.consent_hash_logs;
create policy "service_role_all_consent_hash_logs"
  on public.consent_hash_logs for all to service_role using (true) with check (true);

drop policy if exists "service_role_all_erasure_certificates" on public.erasure_certificates;
create policy "service_role_all_erasure_certificates"
  on public.erasure_certificates for all to service_role using (true) with check (true);

drop policy if exists "service_role_all_breach_incidents" on public.breach_incidents;
create policy "service_role_all_breach_incidents"
  on public.breach_incidents for all to service_role using (true) with check (true);

drop policy if exists "service_role_all_activity_cache" on public.activity_cache;
create policy "service_role_all_activity_cache"
  on public.activity_cache for all to service_role using (true) with check (true);

