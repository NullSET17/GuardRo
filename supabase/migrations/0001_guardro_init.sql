-- OWNER: Person A. GuardRO / ShopBharat schema. Contract: ARCHITECTURE.md §3.
-- RLS is ENABLED on every table with NO anon/authenticated policies: all access goes through
-- Next.js API routes using SUPABASE_SERVICE_ROLE_KEY (server-only). Deny-by-default for clients.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- Layer 1: users
create table if not exists public.users (
  id                   text primary key check (id ~ '^user_[0-9]+$'),
  full_name            text not null,
  email                text,
  phone                text,
  address              text,
  city                 text,
  is_anonymized        boolean not null default false,
  anonymized_at        timestamptz,
  retention_expires_at timestamptz not null default (now() + interval '1 year'),
  retention_notice_at  timestamptz,
  created_at           timestamptz not null default now(),
  last_active_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------- Layer 1: orders
-- FK uses ON DELETE RESTRICT: users are NEVER deleted, only anonymized, so orders stay intact.
create table if not exists public.orders (
  id               uuid primary key default gen_random_uuid(),
  user_id          text not null references public.users(id) on delete restrict,
  sku              text not null check (sku in ('SB-COFFEE-499','SB-KURTA-1299','SB-DIYA-799')),
  amount_inr       integer not null check (amount_inr > 0),
  status           text not null default 'placed' check (status in ('placed')),
  idempotency_key  uuid not null unique,
  created_at       timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders(user_id);

-- ---------------------------------------------------------------- Layer 1: consents
create table if not exists public.consents (
  user_id     text not null references public.users(id) on delete restrict,
  purpose     text not null check (purpose in ('promotional_sms','order_delivery','click_analytics')),
  fields      text[] not null,
  granted     boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (user_id, purpose)
);

-- ---------------------------------------------------------------- Layer 1: consent_hash_logs (append-only)
create table if not exists public.consent_hash_logs (
  id               bigserial primary key,
  user_id          text not null references public.users(id) on delete restrict,
  event_type       text not null check (event_type in ('GRANTED','WITHDRAWN','BLOCKED_ACTION','RETENTION_NOTICE','ERASURE_EXECUTED')),
  purpose          text check (purpose in ('promotional_sms','order_delivery','click_analytics')),
  payload_text     text not null,           -- canonical JSON, NO personal data
  hashed_at        text not null,           -- exact ISO string used in the hash material
  previous_hash    char(64) not null,
  current_hash     char(64) not null unique,
  idempotency_key  uuid unique,
  created_at       timestamptz not null default now(),
  -- one successor per link per user => concurrent forks fail with 23505 and are retried
  unique (user_id, previous_hash)
);
create index if not exists consent_hash_logs_user_idx on public.consent_hash_logs(user_id, id);

create or replace function public.guardro_forbid_ledger_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'consent_hash_logs is append-only';
end $$;

drop trigger if exists consent_hash_logs_no_update on public.consent_hash_logs;
create trigger consent_hash_logs_no_update
  before update or delete on public.consent_hash_logs
  for each row execute function public.guardro_forbid_ledger_mutation();

-- ---------------------------------------------------------------- Layer 2: activity_cache
create table if not exists public.activity_cache (
  id          bigserial primary key,
  user_id     text not null references public.users(id) on delete restrict,
  event       text not null,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists activity_cache_user_idx on public.activity_cache(user_id);

-- ---------------------------------------------------------------- erasure_certificates
create table if not exists public.erasure_certificates (
  certificate_id  text primary key,
  user_id         text not null references public.users(id) on delete restrict,
  payload         jsonb not null,
  signature       text not null,
  idempotency_key uuid unique,
  issued_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------- incidents
create table if not exists public.incidents (
  id                text primary key,
  scenario          text not null check (scenario in ('bulk_export','field_scrape')),
  rule              text not null,
  rows_read         integer not null,
  exposed_user_ids  text[] not null,
  exposed_fields    text[] not null,
  severity          text not null check (severity in ('low','medium','high','critical')),
  user_alert        text not null,
  regulator_draft   text not null,
  source            text not null check (source in ('gemini','fallback')),
  detected_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS on ALL tables
alter table public.users                enable row level security;
alter table public.orders               enable row level security;
alter table public.consents             enable row level security;
alter table public.consent_hash_logs    enable row level security;
alter table public.activity_cache       enable row level security;
alter table public.erasure_certificates enable row level security;
alter table public.incidents            enable row level security;

-- ---------------------------------------------------------------- Atomic FK-safe erasure (Layer 1 + activity_cache)
-- Storage objects (Layer 2 bucket) are removed by the API route BEFORE calling this function.
create or replace function public.guardro_erase_user(p_user_id text)
returns table (orders_preserved integer, activity_rows_deleted integer)
language plpgsql security definer set search_path = public as $$
declare
  v_deleted integer;
  v_orders  integer;
begin
  delete from public.activity_cache where user_id = p_user_id;
  get diagnostics v_deleted = row_count;

  update public.users
     set full_name = 'ANONYMIZED_' || regexp_replace(p_user_id, '^user_', ''),
         email = null, phone = null, address = null, city = null,
         is_anonymized = true, anonymized_at = now()
   where id = p_user_id;

  update public.consents set granted = false, updated_at = now() where user_id = p_user_id;

  select count(*) into v_orders from public.orders where user_id = p_user_id;
  return query select v_orders, v_deleted;
end $$;

revoke all on function public.guardro_erase_user(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- Storage bucket (private)
insert into storage.buckets (id, name, public)
values ('user-artifacts', 'user-artifacts', false)
on conflict (id) do nothing;

