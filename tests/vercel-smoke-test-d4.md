# GuardRO × ShopBharat — Live Vercel Smoke Test Report (D4)

- **Tester Role:** Person D (QA, Security & Docs Lead)
- **Tested URL:** `https://guardro17.vercel.app/` (and `https://guardro17.vercel.app/incidents`)
- **Timestamp (UTC):** `2026-12-20T01:09:38Z` – `2026-12-20T01:13:29Z` (`2026-12-20 06:39–06:43 IST`)
- **Result:** **PASS (Fallback / Demo Mode)** with **Environment & Scope-Drift Findings** noted below.

---

## 1. Endpoint & Network Status Matrix (Zero `500` / `504` Errors)

| Endpoint / Asset | Method | HTTP Status | Latency | Notes |
|---|---|---|---|---|
| `https://guardro17.vercel.app/api/health` | `GET` | `200 OK` | `2016 ms` | `{"status":"ok","timestamp":"2026-12-20T01:09:38.323Z","readiness":{"aiKeyPresent":false,"supabasePresent":false}}` |
| `https://guardro17.vercel.app/` | `GET` | `200 OK` | `166 ms` | Hydrated cleanly |
| `https://guardro17.vercel.app/incidents` | `GET` | `200 OK` | `651 ms` | Hydrated cleanly |
| `https://guardro17.vercel.app/api/governance/user_402` | `GET` | `200 OK` | `635 ms` | Returned `success: true` with `Ananya Kulkarni` (`user_402`) governance payload |
| Next.js static chunks, CSS, fonts, `/_next/image`, `?_rsc=` | `GET` | `200 OK` | — | Zero `4xx`, `500`, or `504` responses observed |

- **`console.error` count:** `0`
- **Uncaught `pageerror` count:** `0`

---

## 2. Browser Smoke Flow Results

| Step | Status | Observed Behavior |
|---|---|---|
| **1. Top Telemetry & Workstation (`/`)** | **PARTIAL (UI Structure Drift)** | Loads a 3-step onboarding flow (`Step 1 of 3 · Fast Demo Login` → `Step 2 of 3 · Privacy Policy & Terms` → `Step 3` workstation) rather than opening directly on the split workstation. Demo chips (`user_402`, `user_108`, `user_315`), `EN · हिन्दी · ಕನ್ನಡ` toggle, and `SHA-256: VERIFIED` badge (`Privacy Settings` → `Live Audit Hash Chain & 2-Layer Storage Proof`) all work interactively. |
| **2. ShopBharat Quick Order (`/`)** | **PASS (Tested on `user_108`)** | Storefront displays 4 products (`SB-COFFEE-499`, `SB-KURTA-1299`, `SB-DIYA-799`, plus `SB-CHAI-599` `₹599`) with `Buy Now` buttons. Clicking `Buy Now` on `South Indian Filter Coffee Kit` (`₹499`) incremented `Orders` `1 → 2`, showed toast `Order placed: South Indian Filter Coffee Kit (₹499)`, and updated Layer 1 `orders: 2 intact rows (FK preserved)` + Layer 2 `Bucket user-artifacts: 5 objects`. |
| **3. Consent & Middleware Enforcement (`/`)** | **PASS (Client-Side Simulation)** | On `user_108`, `Test Promotional SMS` with `Promotional SMS` `ALLOWED` showed `200 OK — Promotional SMS dispatched`. Toggling to `WITHDRAWN` and re-testing showed `403 Blocked by GuardRO Middleware` and appended `WITHDRAWN` + `BLOCKED_ACTION` links to the SHA-256 chain (`6 → 8` events). |
| **4. Retention / Erasure Flow (`/`)** | **PASS (Tested on `user_108`; `user_402` preserved)** | Clicking `Simulate 1-Year Retention Expiry` anonymized `Rohan Verma • user_108` to `ANONYMIZED_108`, preserved `2` intact `orders` rows, switched all 3 consents to `WITHDRAWN`, marked `activity_cache: Purged`, and disabled `Erase My Data` (`Erased (ANONYMIZED_108)`). |
| **5. Incidents Console Parity (`/incidents`)** | **PASS (Minor Draft-Count Mismatch)** | `Simulate Bulk User Export Attack` updated the badge to `critical · 500 users · fallback · 0ms`, rendered `email, phone, address`, Plain-Language User & Support Alert, and `Regulator Incident Report Draft · Guidance Draft — Not Legal Certification` (note: draft body text still stated `187` rows/Data Principals). |
| **6. Mandatory Disclaimers (`/` & `/incidents`)** | **PASS (Minor Footer Shortening on `/`)** | Both required disclaimers appear verbatim on `/incidents` and inside Step 3 `2-Layer Lineage & Erasure Proof` on `/`. On `/`, the persistent footer shortens the second disclaimer to `"Cannot remotely erase data copies already transferred to external third parties."`. |

---

## 3. Blockers & Action Items for Team

1. **Vercel Environment Variables Missing (`P0` for Live DB/AI):**
   - `GET /api/health` reports `"aiKeyPresent": false` and `"supabasePresent": false`.
   - Mirror `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `GUARDRO_SIGNING_SECRET` into **Vercel → Project → Settings → Environment Variables** and redeploy.
2. **Client Mutations Not Calling `/api/*` Routes (`P0` for Person B):**
   - During the browser smoke flow, `Buy Now`, consent toggles, `Test Promotional SMS`, retention/erasure, and breach simulation ran purely in client-side fallback state without firing `POST /api/*` requests.
3. **Scope / Copy Alignment (`P1` for Person C):**
   - Remove or bypass the 3-step login gate on `/` per the locked 2-page no-login-wall rule, align the 3-product catalog (`Quick Order`), sync the `/incidents` draft count (`500` vs `187`), and include the full verbatim `DISCLAIMERS.scopeLimitation` string in the `/` footer.
