# ARCHITECTURE.md — GuardRO Living API, Data-Flow & Supabase Schema Contract

> **Owner: Person A (Team Lead & Backend Architect).**
> This is the single source of truth for every route, payload, middleware signature, data flow, Supabase table, and invariant for **GuardRO** embedded into **ShopBharat** (an Indian D2C online shopping store modeled on the hackathon seed domain, featuring judging customer `user_402` — Ananya Kulkarni, plus demo customers `user_108` — Rohan Verma and `user_315` — Meera Nair).
> Person B mirrors these contracts in `src/types/**` and `src/lib/api-client.ts`; Person C consumes them via `src/lib/mock-data.ts` and UI components. Change **this file first**, then code.
> **Version:** `v0.2.0` · **Last updated:** 2026-12-20

---

## 1. System Overview & Locked 2-Page Scope

- **Scope lock:** **Strictly 2 pages only — `/` and `/incidents`.** No login walls, no authentication gates, and no separate cart/checkout pages.
- **Host domain:** **ShopBharat** (Indian D2C online shopping store) embedded directly inside `/` so judges experience a realistic storefront *and* real-time **GuardRO** privacy governance on one screen.
- **Demo customers:**
  - `user_402` — **Ananya Kulkarni** (primary judging customer; anonymizes to `ANONYMIZED_402`)
  - `user_108` — **Rohan Verma** (demo customer; anonymizes to `ANONYMIZED_108`)
  - `user_315` — **Meera Nair** (demo customer; anonymizes to `ANONYMIZED_315`)
- **Trust boundary:** Clients never access Supabase directly. All privileged Postgres and Storage operations run strictly inside Next.js Route Handlers (`src/app/api/**`) using `SUPABASE_SERVICE_ROLE_KEY`. Row Level Security (RLS) is enabled on all 7 tables with deny-by-default client access.

### Data-Flow Diagram

```mermaid
flowchart LR
  UI["Browser: / and /incidents (Client leaf components)"] -->|"apiRequest() + AbortController"| API["Next.js Route Handlers (src/app/api/**)"]
  API --> RL["checkRateLimit(getClientIp)"]
  RL --> Z["zod Request Validation (<= 10,000 chars)"]
  Z --> MW["withGuardRO(purposeCode, handler) (src/lib/guardro-middleware.ts)"]
  MW --> L1[("Layer 1: Supabase Postgres (RLS on all 7 tables)")]
  MW --> L2[("Layer 2: Storage bucket user-artifacts + activity_cache")]
  MW --> AI["Gemini Native JSON Mode (<= 9000ms AbortController) + Deterministic Fallback"]
  UI -. "offline / network drop / 503" .-> MOCK["Stage Demo Fallback: src/lib/mock-data.ts"]
```

### Environment Variables (All Server-Only)

| Key | Required | Used by |
|---|---|---|
| `GEMINI_API_KEY` | optional (deterministic fallback if missing) | `src/lib/server/ai.ts`, `POST /api/breach/simulate` |
| `SUPABASE_URL` | yes for live data | `src/lib/server/supabase.ts`, `GET /api/health` |
| `SUPABASE_ANON_KEY` | readiness check only | `GET /api/health` |
| `SUPABASE_SERVICE_ROLE_KEY` | yes for live data | `src/lib/server/supabase.ts` (never exposed to client bundles) |
| `GUARDRO_SIGNING_SECRET` | optional | Erasure Certificate HMAC-SHA256 signing (`unsigned-demo` if absent) |

**Never** prefix private keys with `NEXT_PUBLIC_`. Keep `.env.local` in `.gitignore`; only `.env.example` may be tracked in Git.

---

## 2. Confirmed 2-Page Interface & Data-Flow Blueprint

### Page 1: `/` — GuardRO Split Workstation (ShopBharat Storefront & Governance Hub)

- **Top Telemetry & Disclaimer Bar:**
  - **ShopBharat × GuardRO** brand header.
  - Active customer switcher defaulting to `user_402` (**Ananya Kulkarni**), plus **3 clickable demo chips** sourced from `src/lib/mock-data.ts` (`user_402`, `user_108`, `user_315`). Switching calls `GET /api/governance/[userId]` (with `AbortController` cancellation and Stage Demo Fallback).
  - **`English` / `हिन्दी`** language toggle affecting all purpose consent cards and Web Speech API voice readout (`en-IN` / `hi-IN`).
  - `font-mono` live **SHA-256 hash-chain verification badge** reflecting `chainVerified` (`true` -> verified, `false` -> broken link alert).
  - Persistent **Guidance-Only disclaimer banner:** *"Guidance tool only — does not certify legal compliance"*
- **Left Pane (`lg:col-span-5` — Interactive ShopBharat Store & GuardRO Consent Controls):**
  - **Compact ShopBharat Storefront Strip:** 3 Indian D2C product cards with a 1-click **"Quick Order"** button (`POST /api/orders/quick`, writing a live order row to Layer 1 Postgres `orders` and an analytics/invoice artifact to Layer 2 Storage `user-artifacts` + `activity_cache`) and a live **active orders count badge** (`orders.length`).
  - **Point-by-Point Purpose Consent Cards:** Bilingual (`English` / `हिन्दी`) plain-language cards mapping each personal field directly to its single purpose (no bundled consent), each with **Web Speech API voice readout** (`speechSynthesis`, feature-detected) and an **instant toggle** (`POST /api/consent/toggle`):
    - `phone` -> `marketing_sms` (*Promotional SMS*)
    - `email, address` -> `order_fulfillment` (*Order Delivery & Invoices*)
    - `analytics_events` -> `behavioral_analytics` (*Click Analytics*)
  - **Action & Rights Bar:**
    - Live **"Test Send Marketing SMS"** middleware enforcement button (keyboard shortcut: `Ctrl/Cmd + Enter` -> `POST /api/actions/marketing`).
    - **"Simulate 1-Year Retention Expiry"** button (`POST /api/retention/simulate`).
    - **"Erase My Data"** trigger (`POST /api/erasure/execute` with `triggerReason: "USER_REQUEST"`).
- **Right Pane (`lg:col-span-7` — GuardRO Governance Engine Telemetry):**
  - **Tab 1 — Tamper-Evident Hash Ledger:** Real-time append-only stream of `GRANTED`, `WITHDRAWN`, and `BLOCKED_ACTION` events displaying `previous_hash` -> `current_hash` (`SHA-256`) links with one-click copy + `sonner` toast.
  - **Tab 2 — 2-Layer Data Lineage & Erasure Proof:** Live status of **Layer 1** (Supabase Postgres relational tables) and **Layer 2** (Supabase Storage bucket `user-artifacts` + `activity_cache`), intact non-personal `orders` count after PII anonymization (`ANONYMIZED_402`), and downloadable signed **Erasure Certificate** (explicitly disclosing third-party storage scope limitations).

#### Fixed ShopBharat Product Catalog

| `productId` | `productTitle` | Hindi Label | `amountInr` (₹) |
|---|---|---|---|
| `SB-COFFEE-499` | Filter Coffee Kit | फ़िल्टर कॉफ़ी किट | `499` |
| `SB-KURTA-1299` | Handloom Cotton Kurta | हथकरघा सूती कुर्ता | `1299` |
| `SB-DIYA-799` | Brass Diya Set | पीतल दीया सेट | `799` |

#### Fixed Purpose-to-Field Map

| `field_key` | `purpose_code` | English `plain_title` | Hindi Summary Intent |
|---|---|---|---|
| `phone` | `marketing_sms` | Promotional SMS | प्रचार एसएमएस — केवल ऑफ़र संदेश भेजने हेतु |
| `email, address` | `order_fulfillment` | Order Delivery & Invoices | ऑर्डर डिलीवरी और चालान — केवल ऑर्डर भेजने और बिलिंग हेतु |
| `analytics_events` | `behavioral_analytics` | Click Analytics | क्लिक एनालिटिक्स — स्टोर अनुभव सुधारने हेतु |

---

### Page 2: `/incidents` — GuardRO Breach Detection, Scoping & Regulator Draft Console

- **Left Pane (`lg:col-span-5` — Anomaly & Bulk-Export Simulator):**
  - Active anomaly rule card displaying **`Bulk Read > 50 user rows`**.
  - Simulation buttons calling `POST /api/breach/simulate`:
    - **"Simulate Bulk User Export Attack"** (`attackType: "BULK_USER_EXPORT"`)
    - **"Simulate Unauthorized Field Scrape"** (`attackType: "UNAUTHORIZED_FIELD_SCRAPE"`)
  - **`Esc`** keyboard shortcut to reset the active simulation selection.
  - Historical breach incident feed hydrated from `breach_incidents`.
- **Right Pane (`lg:col-span-7` — Exposure Scope & Dual Plain-Language Outputs):**
  - **Blast-radius scoping summary:** `exposedUsersCount` (e.g., `500` including `user_402`) + field badges (`email`, `phone`, `address`) + `severity` (`HIGH` / `CRITICAL`).
  - **Plain-Language User & Support Alert:** copy-ready plain-text alert (`userPlainAlert`).
  - **Regulator Incident Report Draft:** copy-ready structured report (`regulatorReportDraft`) stamped with **"Guidance Draft — Not Legal Certification"**.

---

## 3. Two-Layer Supabase Storage & Database Schemas (RLS Enabled on All Tables)

### Storage Layer 1 — Supabase Postgres Relational Tables

```sql
-- 1. users (Layer 1 — NEVER deleted on erasure; PII anonymized in place)
create table if not exists public.users (
  id                   text primary key,
  full_name            text,
  email                text,
  phone                text,
  address              text,
  retention_expires_at timestamptz not null,
  erased_at            timestamptz,
  created_at           timestamptz default now()
);

-- 2. orders (Layer 1 — ON DELETE RESTRICT enforces non-personal order preservation upon PII anonymization)
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  order_code    text not null,
  user_id       text not null references public.users(id) on delete restrict,
  product_title text not null,
  amount_inr    integer not null,
  created_at    timestamptz default now()
);

-- 3. consents (Layer 1 — point-by-point bilingual purpose records; no bundled consent)
create table if not exists public.consents (
  id                uuid primary key default gen_random_uuid(),
  user_id           text not null references public.users(id) on delete cascade,
  field_key         text not null,
  purpose_code      text not null,
  plain_title       text not null,
  plain_description text not null,
  hindi_summary     text not null,
  granted           boolean not null default true,
  updated_at        timestamptz default now(),
  unique (user_id, purpose_code)
);

-- 4. consent_hash_logs (Layer 1 — append-only SHA-256 hash chain)
create table if not exists public.consent_hash_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null,
  purpose_code  text not null,
  action        text not null check (action in ('GRANTED','WITHDRAWN','BLOCKED_ACTION')),
  previous_hash text not null,
  current_hash  text not null,
  created_at    timestamptz default now()
);

-- Append-only guard: forbid UPDATE and DELETE on consent_hash_logs
create or replace function public.guardro_forbid_ledger_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'consent_hash_logs is append-only';
end $$;

drop trigger if exists consent_hash_logs_no_update on public.consent_hash_logs;
create trigger consent_hash_logs_no_update
  before update or delete on public.consent_hash_logs
  for each row execute function public.guardro_forbid_ledger_mutation();

-- 5. erasure_certificates (Layer 1 — signed proof of 2-layer erasure + scope disclosure)
create table if not exists public.erasure_certificates (
  id                      uuid primary key default gen_random_uuid(),
  certificate_code        text not null,
  user_id                 text not null,
  trigger_reason          text not null,
  layers_cleared          jsonb not null,
  retained_orders_count   integer not null,
  signature_hash          text not null,
  scope_limitation_notice text not null,
  created_at              timestamptz default now()
);

-- 6. breach_incidents (Layer 1 — scoped anomaly records & dual plain-language drafts)
create table if not exists public.breach_incidents (
  id                     uuid primary key default gen_random_uuid(),
  incident_code          text not null,
  severity               text not null check (severity in ('HIGH','CRITICAL')),
  anomaly_type           text not null,
  exposed_users_count    integer not null,
  exposed_fields         jsonb not null,
  user_plain_alert       text not null,
  regulator_report_draft text not null,
  created_at             timestamptz default now()
);
```

### Storage Layer 2 — Supabase Storage Bucket & Secondary Cache

- **Supabase Storage Bucket `user-artifacts` (private, `public = false`):**
  - Stores `{userId}/session-analytics.json` and order invoice metadata JSON objects (e.g., `{userId}/invoices/{orderCode}.json`).
  - Completely purged (all objects under `{userId}/` deleted) on `POST /api/erasure/execute` and `POST /api/retention/simulate`.
- **Secondary Cache Table `activity_cache`:**

```sql
-- 7. activity_cache (Layer 2 — secondary telemetry cache; deleted on erasure)
create table if not exists public.activity_cache (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null,
  event_type text not null,
  payload    jsonb not null,
  created_at timestamptz default now()
);
```

### Row Level Security (RLS) — Deny-by-Default for Clients

All 7 tables **MUST** have RLS enabled with no `anon` or `authenticated` policies so clients can never bypass GuardRO API routes:

```sql
alter table public.users                enable row level security;
alter table public.orders               enable row level security;
alter table public.consents             enable row level security;
alter table public.consent_hash_logs    enable row level security;
alter table public.erasure_certificates enable row level security;
alter table public.breach_incidents     enable row level security;
alter table public.activity_cache       enable row level security;
```

### Key Table Invariants

| Table | Layer | Erasure Behavior | Key Constraint / Invariant |
|---|---|---|---|
| `users` | 1 | **Anonymized in place** (`full_name = "ANONYMIZED_<n>"`, `email = null`, `phone = null`, `address = null`, `erased_at = now()`) | Never `DELETE`d so foreign keys stay valid |
| `orders` | 1 | **Retained intact** | `user_id references users(id) on delete restrict` enforces zero broken FK links |
| `consents` | 1 | All `granted` set to `false`; rows retained per `unique (user_id, purpose_code)` | `on delete cascade` if a user row were ever manually purged in admin maintenance |
| `consent_hash_logs` | 1 | **Immutable / retained** | Append-only trigger blocks `UPDATE` and `DELETE`; `action in ('GRANTED','WITHDRAWN','BLOCKED_ACTION')` |
| `erasure_certificates` | 1 | **Inserted & retained** | Stores `layers_cleared`, `retained_orders_count`, `signature_hash`, and mandatory `scope_limitation_notice` |
| `breach_incidents` | 1 | **Retained** | `severity in ('HIGH','CRITICAL')`; stores `user_plain_alert` + `regulator_report_draft` |
| `activity_cache` | 2 | **All rows for `user_id` deleted** | Purged alongside Storage bucket objects during 2-layer erasure |
| `user-artifacts` bucket | 2 | **All objects under `{userId}/` deleted** | Private bucket; stores `{userId}/session-analytics.json` and order invoice metadata |

---

## 4. Shared TypeScript Contracts (`ApiResponse<T>`)

Every endpoint **except `GET /api/health`** returns the universal envelope from `src/types/api.ts`:

```ts
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
```

### Canonical Domain Payload Types

```ts
export type PurposeCode = "marketing_sms" | "order_fulfillment" | "behavioral_analytics";
export type ConsentAction = "GRANTED" | "WITHDRAWN" | "BLOCKED_ACTION";
export type ErasureTriggerReason = "USER_REQUEST" | "RETENTION_EXPIRY";
export type BreachAttackType = "BULK_USER_EXPORT" | "UNAUTHORIZED_FIELD_SCRAPE";
export type BreachSeverity = "HIGH" | "CRITICAL";

export interface UserRecord {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  retentionExpiresAt: string;
  erasedAt: string | null;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  productTitle: string;
  amountInr: number;
  createdAt: string;
}

export interface ConsentPurposeRecord {
  id: string;
  userId: string;
  fieldKey: string;
  purposeCode: PurposeCode | string;
  plainTitle: string;
  plainDescription: string;
  hindiSummary: string;
  granted: boolean;
  updatedAt: string;
}

export interface ConsentHashLogRecord {
  id: string;
  userId: string;
  purposeCode: PurposeCode | string;
  action: ConsentAction;
  previousHash: string;
  currentHash: string;
  createdAt: string;
}

export interface Layer2Status {
  storageFilesCount: number;
  cacheRowsCount: number;
}

export interface ErasureCertificateRecord {
  id: string;
  certificateCode: string;
  userId: string;
  triggerReason: ErasureTriggerReason | string;
  layersCleared: {
    layer1Postgres: { table: "users"; anonymizedFullName: string; piiColumnsNulled: string[] };
    layer2Storage: { bucket: "user-artifacts"; storageFilesDeleted: number };
    layer2Cache: { table: "activity_cache"; cacheRowsDeleted: number };
  };
  retainedOrdersCount: number;
  signatureHash: string;
  scopeLimitationNotice: string;
  createdAt: string;
}

export interface BreachIncidentRecord {
  id: string;
  incidentCode: string;
  severity: BreachSeverity;
  anomalyType: BreachAttackType | string;
  exposedUsersCount: number;
  exposedFields: string[];
  userPlainAlert: string;
  regulatorReportDraft: string;
  createdAt: string;
}

export interface GovernanceSnapshot {
  user: UserRecord;
  purposes: ConsentPurposeRecord[];
  hashLogs: ConsentHashLogRecord[];
  chainVerified: boolean;
  orders: OrderRecord[];
  layer2Status: Layer2Status;
  certificates: ErasureCertificateRecord[];
  incidents: BreachIncidentRecord[];
  latencyMs: number;
}
```

---

## 5. Exact API Endpoints & Request/Response JSON Contracts

**Global handler rules:**
- Validate every request body and path parameter with `zod` (`.strict()` where appropriate; cap all text inputs at `<= 10,000` characters).
- Extract client IP safely via `request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1"` (**never `request.ip`**).
- Call `checkRateLimit(ip)` (`15` requests / `60,000ms` sliding window) on every mutating and AI route; return HTTP `429` with `Retry-After` seconds header when exceeded.
- Never leak stack traces, SQL errors, or internal paths in JSON responses.

---

### 5.1 `GET /api/health`

Readiness probe (raw JSON, not wrapped in `ApiResponse<T>`; `Cache-Control: no-store`). Reports booleans only and never exposes secret values.

- **Response `200 OK`:**
```json
{
  "status": "ok",
  "timestamp": "2026-12-20T02:42:00.000Z",
  "readiness": {
    "aiKeyPresent": true,
    "supabasePresent": true
  }
}
```

---

### 5.2 `GET /api/governance/[userId]`

Returns the full `GovernanceSnapshot` for the requested customer.

- **Path param (`zod`):** `userId: z.string().regex(/^user_[0-9]+$/)` (demo IDs: `"user_402"`, `"user_108"`, `"user_315"`).
- **Response `200 OK` (`ApiResponse<GovernanceSnapshot>`):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_402",
      "fullName": "Ananya Kulkarni",
      "email": "an****@example.in",
      "phone": "+91 98•••••210",
      "address": "12 Prabhat Road, Pune",
      "retentionExpiresAt": "2027-12-01T09:00:00.000Z",
      "erasedAt": null,
      "createdAt": "2026-12-01T09:00:00.000Z"
    },
    "purposes": [
      {
        "id": "uuid",
        "userId": "user_402",
        "fieldKey": "phone",
        "purposeCode": "marketing_sms",
        "plainTitle": "Promotional SMS",
        "plainDescription": "We use your phone number only to send promotional offers. Turning this off never blocks orders.",
        "hindiSummary": "हम आपका फ़ोन नंबर केवल प्रचार ऑफ़र भेजने के लिए उपयोग करते हैं। इसे बंद करने पर ऑर्डर प्रभावित नहीं होंगे।",
        "granted": false,
        "updatedAt": "2026-12-10T14:30:00.000Z"
      }
    ],
    "hashLogs": [
      {
        "id": "uuid",
        "userId": "user_402",
        "purposeCode": "marketing_sms",
        "action": "WITHDRAWN",
        "previousHash": "0000000000000000000000000000000000000000000000000000000000000000",
        "currentHash": "<64-char-sha256-hex>",
        "createdAt": "2026-12-10T14:30:00.000Z"
      }
    ],
    "chainVerified": true,
    "orders": [
      {
        "id": "uuid",
        "orderCode": "ORD-SB-1001",
        "userId": "user_402",
        "productTitle": "Filter Coffee Kit",
        "amountInr": 499,
        "createdAt": "2026-12-12T10:00:00.000Z"
      }
    ],
    "layer2Status": {
      "storageFilesCount": 2,
      "cacheRowsCount": 5
    },
    "certificates": [],
    "incidents": [],
    "latencyMs": 42
  }
}
```
- **Error responses:** `400 Invalid request.` · `404 Not found.` · `503 Data store unavailable.` (triggers Stage Demo Fallback in UI) · `500 Internal error.`

---

### 5.3 `POST /api/orders/quick`

Inserts a live order row into Layer 1 (`orders`) and writes a corresponding event artifact to Layer 2 (`activity_cache` and `user-artifacts/{userId}/session-analytics.json` / order invoice metadata).

- **Request (`zod`):**
```ts
const quickOrderSchema = z.object({
  userId: z.string().min(1).max(64),
  productId: z.string().min(1).max(64),
  productTitle: z.string().min(1).max(200),
  amountInr: z.number().int().positive().max(1_000_000),
}).strict();
```
- **Request JSON:**
```json
{
  "userId": "user_402",
  "productId": "SB-COFFEE-499",
  "productTitle": "Filter Coffee Kit",
  "amountInr": 499
}
```
- **Behavior:** Validate `productId` and `amountInr` against the server-side ShopBharat catalog when strict pricing applies. Reject with `409` if `users.erased_at` is non-null. Insert order into `orders`, insert event row into `activity_cache`, upload/update `{userId}/session-analytics.json` (and invoice metadata) in bucket `user-artifacts`, then recount Layer 2 artifacts.
- **Response `200 OK` (`ApiResponse<{ order: OrderRecord; layer2Status: Layer2Status }>`):**
```json
{
  "success": true,
  "data": {
    "order": {
      "id": "uuid",
      "orderCode": "ORD-SB-4029",
      "userId": "user_402",
      "productTitle": "Filter Coffee Kit",
      "amountInr": 499,
      "createdAt": "2026-12-20T02:42:10.000Z"
    },
    "layer2Status": {
      "storageFilesCount": 3,
      "cacheRowsCount": 6
    }
  }
}
```
- **Error responses:** `400` · `404` · `409` · `429` · `500` · `503`.

---

### 5.4 `POST /api/consent/toggle`

Updates the customer's purpose consent row in `consents`, computes the next SHA-256 chain link, and appends an immutable entry to `consent_hash_logs`.

- **Request (`zod`):**
```ts
const consentToggleSchema = z.object({
  userId: z.string().min(1).max(64),
  purposeCode: z.string().min(1).max(64),
  granted: z.boolean(),
}).strict();
```
- **Request JSON:**
```json
{
  "userId": "user_402",
  "purposeCode": "marketing_sms",
  "granted": false
}
```
- **Hash calculation:**
  - `action = granted ? "GRANTED" : "WITHDRAWN"`
  - `previousHash` = latest `current_hash` for `userId` in `consent_hash_logs`, or genesis `"0".repeat(64)`
  - `timestamp` = exact ISO string written to `created_at`
  - `current_hash = sha256(userId|purposeCode|action|previousHash|timestamp)` (UTF-8, lowercase hex)
- **Response `200 OK` (`ApiResponse<{ purpose: ConsentPurposeRecord; logEntry: ConsentHashLogRecord }>`):**
```json
{
  "success": true,
  "data": {
    "purpose": {
      "id": "uuid",
      "userId": "user_402",
      "fieldKey": "phone",
      "purposeCode": "marketing_sms",
      "plainTitle": "Promotional SMS",
      "plainDescription": "We use your phone number only to send promotional offers. Turning this off never blocks orders.",
      "hindiSummary": "हम आपका फ़ोन नंबर केवल प्रचार ऑफ़र भेजने के लिए उपयोग करते हैं। इसे बंद करने पर ऑर्डर प्रभावित नहीं होंगे।",
      "granted": false,
      "updatedAt": "2026-12-20T02:42:15.000Z"
    },
    "logEntry": {
      "id": "uuid",
      "userId": "user_402",
      "purposeCode": "marketing_sms",
      "action": "WITHDRAWN",
      "previousHash": "<previous-64-char-hex>",
      "currentHash": "<new-64-char-hex>",
      "createdAt": "2026-12-20T02:42:15.000Z"
    }
  }
}
```
- **Error responses:** `400` · `404` · `409` (if anonymized) · `429` · `500` · `503`.

---

### 5.5 `POST /api/actions/marketing`

Demonstrates **drop-in GuardRO middleware enforcement**. The route handler is wrapped by **`withGuardRO("marketing_sms", handler)`** in `src/lib/guardro-middleware.ts`. No real SMS is ever sent.

- **Request (`zod`):**
```ts
const marketingActionSchema = z.object({
  userId: z.string().min(1).max(64),
  campaignText: z.string().trim().min(1).max(10_000).optional(),
}).strict();
```
- **Request JSON:**
```json
{
  "userId": "user_402",
  "campaignText": "Monsoon Filter Coffee Sale — 20% off today!"
}
```
- **Middleware Contract (`src/lib/guardro-middleware.ts`):**
```ts
export function withGuardRO(
  purposeCode: PurposeCode,
  handler: (context: { request: Request; userId: string; body: Record<string, unknown> }) => Promise<Response>,
): (request: Request) => Promise<Response>;
```
  1. Checks `checkRateLimit(getClientIp(request))` and parses `userId` with `zod`.
  2. Looks up `(user_id, purpose_code)` in `consents` (and verifies `users.erased_at IS NULL`).
  3. **If `granted === false` (or user erased):** appends `BLOCKED_ACTION` to `consent_hash_logs` using `sha256(userId|purposeCode|"BLOCKED_ACTION"|previousHash|timestamp)` and short-circuits with HTTP **`403`** without executing `handler`.
  4. **If `granted === true`:** delegates directly to `handler`.
- **Response `403 Forbidden` (consent withdrawn or user erased):**
```json
{
  "success": false,
  "error": "Blocked by GuardRO Middleware: user withdrew marketing_sms consent",
  "data": {
    "blocked": true,
    "logEntry": {
      "id": "uuid",
      "userId": "user_402",
      "purposeCode": "marketing_sms",
      "action": "BLOCKED_ACTION",
      "previousHash": "<previous-64-char-hex>",
      "currentHash": "<new-64-char-hex>",
      "createdAt": "2026-12-20T02:42:20.000Z"
    }
  }
}
```
- **Response `200 OK` (consent granted):**
```json
{
  "success": true,
  "data": {
    "sent": true,
    "recipientPhone": "+91 98•••••210"
  }
}
```
- **Error responses:** `400` · `403` · `404` · `429` · `500` · `503`.

---

### 5.6 `POST /api/erasure/execute`

Executes **foreign-key-safe 2-layer erasure** without deleting historical `orders`.

- **Request (`zod`):**
```ts
const erasureExecuteSchema = z.object({
  userId: z.string().min(1).max(64),
  triggerReason: z.enum(["USER_REQUEST", "RETENTION_EXPIRY"]).optional(),
}).strict();
```
- **Request JSON:**
```json
{
  "userId": "user_402",
  "triggerReason": "USER_REQUEST"
}
```
- **Execution Steps:**
  1. **Layer 2 Storage Purge:** list and delete all files under `user-artifacts/{userId}/` (e.g., `session-analytics.json` and invoice metadata). Record `storageFilesDeleted`.
  2. **Layer 2 Cache Purge:** delete all rows for `userId` from `activity_cache`. Record `cacheRowsDeleted`.
  3. **Layer 1 PII Anonymization (FK-Safe):** update `users` where `id = userId`:
     - `full_name = "ANONYMIZED_" + numericSuffix(userId)` (for `user_402`: **`"ANONYMIZED_402"`**)
     - `email = null`, `phone = null`, `address = null`, `erased_at = now()`
     - Set all `consents.granted = false` for `userId`.
     - `orders` remain untouched (`ON DELETE RESTRICT` guarantees zero broken FK links). Query `retainedOrdersCount`.
  4. **Sign & Persist Certificate:** build `erasure_certificates` row including `certificate_code`, `trigger_reason`, `layers_cleared`, `retained_orders_count`, `signature_hash` (HMAC-SHA256 with `GUARDRO_SIGNING_SECRET`, or SHA-256 demo signature if absent), and mandatory `scope_limitation_notice`. Insert into `erasure_certificates`.
  5. *(Idempotency)* If `users.erased_at` is already set, return the latest existing `erasure_certificates` row and current `retainedOrdersCount` without re-deleting.
- **Response `200 OK` (`ApiResponse<{ certificate: ErasureCertificateRecord; retainedOrdersCount: number }>`):**
```json
{
  "success": true,
  "data": {
    "certificate": {
      "id": "uuid",
      "certificateCode": "GRO-CERT-402-1766198540",
      "userId": "user_402",
      "triggerReason": "USER_REQUEST",
      "layersCleared": {
        "layer1Postgres": {
          "table": "users",
          "anonymizedFullName": "ANONYMIZED_402",
          "piiColumnsNulled": ["email", "phone", "address"]
        },
        "layer2Storage": {
          "bucket": "user-artifacts",
          "storageFilesDeleted": 3
        },
        "layer2Cache": {
          "table": "activity_cache",
          "cacheRowsDeleted": 6
        }
      },
      "retainedOrdersCount": 2,
      "signatureHash": "<64-char-hex-signature>",
      "scopeLimitationNotice": "Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.",
      "createdAt": "2026-12-20T02:42:30.000Z"
    },
    "retainedOrdersCount": 2
  }
}
```
- **Error responses:** `400` · `404` · `429` · `500` · `503`.

---

### 5.7 `POST /api/retention/simulate`

Simulates DPDP **365-day (1-year) retention expiry** with an advance warning notice and executes scheduled 2-layer erasure (`triggerReason: "RETENTION_EXPIRY"`).

- **Request (`zod`):**
```ts
const retentionSimulateSchema = z.object({
  userId: z.string().min(1).max(64),
}).strict();
```
- **Request JSON:**
```json
{
  "userId": "user_402"
}
```
- **Behavior:** Builds a plain-language 365-day advance retention warning notice (`advanceNotice`), then executes the exact 2-layer erasure flow from §5.6 with `triggerReason: "RETENTION_EXPIRY"`.
- **Response `200 OK` (`ApiResponse<{ advanceNotice: string; certificate: ErasureCertificateRecord; retainedOrdersCount: number }>`):**
```json
{
  "success": true,
  "data": {
    "advanceNotice": "Advance Retention Notice (365-Day Policy): Account user_402 has reached its 1-year retention threshold. Personal data in Layer 1 (users) and Layer 2 (user-artifacts & activity_cache) is scheduled for anonymization and purge while non-personal order records remain preserved. Guidance only — not legal compliance certification.",
    "certificate": { "...": "same shape as ErasureCertificateRecord with triggerReason: RETENTION_EXPIRY" },
    "retainedOrdersCount": 2
  }
}
```
- **Error responses:** `400` · `404` · `429` · `500` · `503`.

---

### 5.8 `POST /api/breach/simulate`

Intercepts a simulated bulk query exceeding the anomaly threshold (`> 50` rows), scopes exposed users (`500` including `user_402`) and fields (`["email", "phone", "address"]`), calls Gemini native JSON mode to generate dual plain-language outputs, persists to `breach_incidents`, and returns `{ incident }`.

- **Request (`zod`):**
```ts
const breachSimulateSchema = z.object({
  attackType: z.enum(["BULK_USER_EXPORT", "UNAUTHORIZED_FIELD_SCRAPE"]),
  targetUserId: z.string().min(1).max(64).optional(),
}).strict();
```
- **Request JSON:**
```json
{
  "attackType": "BULK_USER_EXPORT",
  "targetUserId": "user_402"
}
```
- **Behavior & AI Safety Contract:**
  1. Applies anomaly rule `Bulk Read > 50 user rows`.
  2. Scopes blast radius: `exposedUsersCount: 500` (including `targetUserId ?? "user_402"`), `exposedFields: ["email", "phone", "address"]`, `severity: attackType === "BULK_USER_EXPORT" ? "CRITICAL" : "HIGH"`.
  3. Calls Gemini (`gemini-2.5-flash`) with:
     - Native JSON output mode (`responseMimeType: "application/json"`).
     - **`AbortController` timeout `<= 9000ms`**.
     - Static `systemInstruction` isolated from untrusted data (placed inside `<untrusted_data>` delimiters).
     - Output sanitized with **markdown fence stripping** (```` ```json ```` / ```` ``` ````), `JSON.parse()` inside `try/catch`, and **`zod` schema validation** (`{ userPlainAlert, regulatorReportDraft }`).
     - **Deterministic fallback** if `GEMINI_API_KEY` is missing, times out, returns invalid JSON, or fails `zod` validation.
  4. Stamps mandatory disclaimers onto both outputs (including *"Guidance Draft — Not Legal Certification"* on `regulatorReportDraft` and *"Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation."*).
  5. Inserts row into `breach_incidents` and returns `{ incident }`.
- **Response `200 OK` (`ApiResponse<{ incident: BreachIncidentRecord }>`):**
```json
{
  "success": true,
  "data": {
    "incident": {
      "id": "uuid",
      "incidentCode": "INC-GRO-2041",
      "severity": "CRITICAL",
      "anomalyType": "BULK_USER_EXPORT",
      "exposedUsersCount": 500,
      "exposedFields": ["email", "phone", "address"],
      "userPlainAlert": "We detected an unusual bulk export affecting 500 ShopBharat accounts, including yours (user_402). Email, phone number, and delivery address may have been viewed. No payment details were exposed. Guidance tool only — does not certify legal compliance.",
      "regulatorReportDraft": "Guidance Draft — Not Legal Certification\nIncident: INC-GRO-2041 (BULK_USER_EXPORT)\nSeverity: CRITICAL\nAffected Records: 500 (includes user_402)\nExposed Fields: email, phone, address\nScope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.\nGuidance only — not legal compliance certification.",
      "createdAt": "2026-12-20T02:42:40.000Z"
    }
  }
}
```
- **Error responses:** `400` · `429` · `500` · `503` (`504` only if a route opts out of deterministic fallback).

---

## 6. SHA-256 Hash-Chain Specification

- **Chain scope:** per `user_id` inside `consent_hash_logs`.
- **Genesis hash:** `"0".repeat(64)`.
- **Formula (locked v0.2.0):**
  ```ts
  current_hash = sha256(`${userId}|${purposeCode}|${action}|${previousHash}|${timestamp}`)
  ```
  UTF-8 encoded, lowercase 64-character hex digest.
- **Allowed `action` values:** `'GRANTED'`, `'WITHDRAWN'`, `'BLOCKED_ACTION'`.
- **Timestamp stability:** `timestamp` is the exact ISO string generated on the server and persisted in `created_at` so recomputation matches during `chainVerified` checks.
- **Immutability:** database trigger `consent_hash_logs_no_update` rejects any `UPDATE` or `DELETE`.
- **Verification:** walk rows ordered oldest -> newest, checking `row.previous_hash === expectedPrev` and recomputed `current_hash === row.current_hash`. Result is exposed as `chainVerified: boolean` on `GET /api/governance/[userId]` and rendered in the top bar badge.

---

## 7. Standard Route Handler Template

```ts
export async function POST(request: Request) {
  const ip = getClientIp(request); // x-forwarded-for split/trim, fallback "127.0.0.1" (never request.ip)
  const rl = checkRateLimit(ip);   // sliding window: 15 req / 60_000ms
  if (!rl.allowed) {
    return fail(429, "Too many requests. Retry shortly.", {
      "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
    });
  }

  const parsed = routeSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return fail(400, "Invalid request.");

  const db = getSupabaseAdmin();
  if (!db) return fail(503, "Data store unavailable.");

  try {
    // ... business logic ...
    return ok(result);
  } catch (err) {
    logServerError("route-name", err); // server-side only
    return fail(500, "Internal error.");
  }
}
```

---

## 8. Mandatory Guardrails & Domain Disclaimers

### 8.1 Mandatory Domain Disclaimers (Zero Exceptions)

1. **Guidance-Only Legal Disclaimer:**
   - All UI views (persistent top bar banner on `/` and `/incidents`), AI outputs, Plain-Language User Alerts, Regulator Incident Report Drafts (stamped ***"Guidance Draft — Not Legal Certification"***), and Erasure Certificates **MUST** carry:
     - ***"Guidance only — not legal compliance certification"*** (UI banner canonical copy: ***"Guidance tool only — does not certify legal compliance."***)
2. **Third-Party Storage Scope Limitation Disclosure:**
   - Every generated **Erasure Certificate** (`scope_limitation_notice` column in `erasure_certificates`) and the **Tab 2 — 2-Layer Data Lineage & Erasure Proof** view **MUST** explicitly disclose:
     - ***"Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation."***

### 8.2 Engineering & Security Guardrails (Obey `AGENTS.md` Pillars 2 & 3)

- **Server-only secrets:** Never prefix `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `GUARDRO_SIGNING_SECRET` with `NEXT_PUBLIC_`. Keep all privileged calls inside `src/app/api/**` and `import "server-only"` modules.
- **Database RLS:** Enabled on all 7 Postgres tables (`users`, `orders`, `consents`, `consent_hash_logs`, `erasure_certificates`, `breach_incidents`, `activity_cache`). Storage bucket `user-artifacts` is private.
- **Input validation & rate limiting:** `zod` on every body/param, text capped at `<= 10,000` characters, safe IP extraction (`x-forwarded-for`, never `request.ip`), `checkRateLimit(ip)` on every public/AI/mutating route.
- **AI safety & resilience:** Native JSON output mode, `AbortController` timeout `<= 9000ms`, markdown fence stripping, `zod` validation in `try/catch`, deterministic fallback, static system prompt isolated from untrusted data.
- **XSS & error hygiene:** Never use `dangerouslySetInnerHTML` on user text or AI outputs; never return raw stack traces, SQL errors, or internal paths in JSON responses.
- **Upload & SSRF limits:** Reject uploads `> 4MB` or outside `application/pdf`, `image/png`, `image/jpeg`, `text/plain` before reading buffers; enforce `https://`-only and block `localhost`, `127.0.0.1`, `0.0.0.0`, and private IP ranges on user-supplied URLs.
- **Client resilience (Person B):** `apiRequest<T>()` never throws; disable submit buttons (`disabled={isLoading}`), cancel duplicate requests with `AbortController`, and fall back to `src/lib/mock-data.ts` (Stage Demo Fallback) on offline/network drop/`503`.

---

## 9. Changelog & Downstream Sync Notice

| Version | Date | Change | By |
|---|---|---|---|
| `v0.1.0` | 2026-12-20 | Initial draft contract, schema, routes, and hash-chain notes | Person A |
| `v0.2.0` | 2026-12-20 | Locked complete ShopBharat × GuardRO 2-page blueprint, exact 2-layer Supabase SQL schemas (`users`, `orders`, `consents`, `consent_hash_logs`, `erasure_certificates`, `breach_incidents`, `activity_cache`, `user-artifacts`), `withGuardRO("marketing_sms", handler)` middleware, exact v0.2.0 API request/response JSON contracts, `sha256(userId\|purposeCode\|action\|previousHash\|timestamp)` chain formula, and mandatory disclaimers | Person A |

### Downstream Alignment Checklist (Next Role-Scoped Turns)

- **Person A:** Align `supabase/migrations/0001_guardro_init.sql`, `supabase/seed.sql`, `src/lib/server/hash-chain.ts`, `src/lib/server/schemas.ts`, add `src/lib/guardro-middleware.ts`, and implement all 7 route handlers in `src/app/api/**`.
- **Person B:** Align `src/types/domain.ts` and `src/lib/api-client.ts` to match §4 and §5 verbatim.
- **Person C:** Align `src/lib/mock-data.ts`, `/`, and `/incidents` components to match §2 verbatim (using `marketing_sms`, `order_fulfillment`, `behavioral_analytics`, `ANONYMIZED_402`, and both mandatory disclaimers).
- **Person D:** Verify `npm run build`, RLS coverage, disclaimer presence, and end-to-end `user_402` demo flow against this contract.
