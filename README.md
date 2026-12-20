# GuardRO × ShopBharat — Real-Time Privacy Governance Middleware

> **Drop-in real-time privacy governance middleware & split-plane compliance workstation**, demoed live inside **ShopBharat** (an Indian D2C online store featuring judging customer `user_402` — Ananya Kulkarni, alongside `user_108` — Rohan Verma and `user_315` — Meera Nair).

> **Guidance tool only — does not certify legal compliance.**
>
> **Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.**

---

## Why GuardRO? (Problem vs. Solution)

Most apps treat privacy as a static checkbox: bundled `"I agree"` prompts, manual SQL deletes that break foreign-key order history, and unverified deletion claims.

**GuardRO** embeds directly into ShopBharat across **2 locked pages (`/` and `/incidents`)** with zero login walls or separate checkout pages:

1. **Live 3-Product ShopBharat Storefront + Foreign-Key-Safe 2-Layer Erasure (`/`):**
   - Embedded 3-product D2C strip (*Filter Coffee Kit — ₹499*, *Handloom Cotton Kurta — ₹1,299*, *Brass Diya Set — ₹799*) with 1-click **Quick Order** writing to Layer 1 Postgres (`orders`) and Layer 2 Storage (`user-artifacts` + `activity_cache`).
   - **Erase My Data** (and **1-Year DPDP Retention Expiry** simulation) anonymizes PII in place (`ANONYMIZED_402`), purges Layer 2 Storage (`user-artifacts`) and `activity_cache`, preserves all placed `orders` with zero broken foreign-key links, and issues a signed **GuardRO Erasure Certificate**.
2. **Purpose-by-Purpose Bilingual Consent & Middleware Enforcement (`/`):**
   - Unbundled, point-by-point cards mapping exact fields to single purposes:
     - `phone` → **Promotional SMS**
     - `email, address` → **Order Delivery & Invoices**
     - `analytics_events` → **Click Analytics**
   - Includes **English & Hindi (`हिन्दी`)** translations, **Web Speech API** voice readout, instant `403 Blocked by GuardRO Middleware` enforcement when consent is withdrawn, and an append-only **SHA-256 hash-chained ledger** (`previous_hash` → `current_hash`).
3. **Breach Detection, Blast-Radius Scoping & Dual Reporting (`/incidents`):**
   - Flags unauthorized bulk queries/exports (`Bulk Read > 50 user rows`), scopes exact exposed customers and fields (`email`, `phone`, `address`), and generates both a **Plain-Language User & Support Alert** and a copy-ready **Regulator Incident Report Draft**.

---

## Architecture

```mermaid
flowchart LR
  UI["2-Page Next.js App Router UI (/ and /incidents)"] -->|"apiRequest() + AbortController"| API["GuardRO API Routes (src/app/api/**)"]

  subgraph Routes["API & Middleware Layer"]
    R1["GET /api/governance/[userId]"]
    R2["POST /api/orders/quick"]
    R3["POST /api/consent/toggle"]
    R4["POST /api/actions/marketing (withGuardRO)"]
    R5["POST /api/erasure/execute & /api/retention/simulate"]
    R6["POST /api/breach/simulate"]
  end

  API --> Routes
  Routes --> L1["Layer 1: Supabase Postgres + RLS (users, orders, consents, consent_hash_logs)"]
  Routes --> L2["Layer 2: Supabase Storage (user-artifacts) + activity_cache"]
  R6 --> AI["Gemini API (<= 9000ms timeout + deterministic fallback)"]
  UI -. "Offline / 503" .-> MOCK["Stage Demo Fallback (src/lib/mock-data.ts)"]
```

---

## Security & Reliability Guardrails

- **Strict Input Validation & Rate Limiting:** Every mutating and AI route validates payloads with `zod` and enforces sliding-window rate limiting (`checkRateLimit(getClientIp(request))`).
- **Append-Only SHA-256 Hash Chain:** Consent grants, withdrawals, and `BLOCKED_ACTION` events are chained per user (`previous_hash` → `current_hash`) and protected against `UPDATE`/`DELETE` via Postgres trigger.
- **Database Row Level Security (RLS):** Enabled across all Supabase tables; privileged `SUPABASE_SERVICE_ROLE_KEY` operations run strictly server-side inside `src/app/api/**`.
- **Race Locks & Offline Resilience:** UI mutations use `AbortController` cancellation, `disabled` pending locks, and idempotency keys, backed by Stage Demo Fallback (`src/lib/mock-data.ts`).
- **Bounded AI Execution:** Breach narrative generation enforces a `<= 9000ms` `AbortController` timeout, native JSON mode, `zod` schema validation, and a deterministic fallback.

---

## Local Setup

### 1. Install & Configure Environment
```bash
npm install
cp .env.example .env.local
```

Fill `.env.local` (server-only — **never** prefix private keys with `NEXT_PUBLIC_`):
- `GEMINI_API_KEY` — Gemini API key (optional; deterministic fallback used if absent)
- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_ANON_KEY` — Supabase anon key (readiness check only)
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server-only)
- `GUARDRO_SIGNING_SECRET` — Optional 32+ char HMAC secret for Erasure Certificates (`unsigned-demo` if empty)

### 2. Initialize Supabase
Run `supabase/migrations/0001_guardro_init.sql` followed by `supabase/seed.sql` in the Supabase SQL Editor, and ensure the private `user-artifacts` Storage bucket exists.

### 3. Run & Verify Build Gate
```bash
npm run dev       # http://localhost:3000 and http://localhost:3000/incidents
npm run build     # Zero-error TypeScript & ESLint production gate
```

Health probe: `GET /api/health` → `{ "status": "ok", "readiness": { "aiKeyPresent": ..., "supabasePresent": ... } }`.

---

## Team NullSET — Role Ownership (`AGENTS.md`)

| Person | Role | Owned Paths |
|---|---|---|
| **Person A** | Team Lead & Backend Architect | `src/app/api/**`, `supabase/**`, `.env.example`, `package.json`, `next.config.ts`, `ARCHITECTURE.md`, `src/lib/rate-limit.ts`, `src/lib/server/**` |
| **Person B** | Full-Stack Integrator | `src/lib/api-client.ts`, `src/types/**`, event/state hooks in `src/app/**/page.tsx` |
| **Person C** | Frontend & UI/UX Designer | `src/components/**`, `src/app/**/page.tsx` (DOM/Tailwind), `src/app/layout.tsx`, `src/app/globals.css`, `src/lib/mock-data.ts` |
| **Person D** | QA, Security & Docs Lead | `README.md`, `tests/**`, `public/**` |

---

## Mandatory Disclaimers

- *"Guidance tool only — does not certify legal compliance."*
- *"Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation."*
