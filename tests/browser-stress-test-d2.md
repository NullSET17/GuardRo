# GuardRO × ShopBharat — Browser Stress Test Report (D2)

- **Tester Role:** Person D (QA, Security & Docs Lead)
- **Date:** 2026-12-20
- **Target URLs:** `http://localhost:3000/` and `http://localhost:3000/incidents`
- **Build / Server:** `npm run dev` (Next.js 15.5.31, local dev server on `localhost:3000`)
- **Scope Rule Check:** Strictly 2 routes (`/` and `/incidents`); no login walls, no separate checkout pages, zero application source files modified.

---

## 1. Executive Summary

| Check | Status | Notes |
|---|---|---|
| **1. Route Load & Mandatory Disclaimers (`/`, `/incidents`)** | **PASS (Foundation Shell)** | Both routes return HTTP `200`, hydrate cleanly, and render both mandatory disclaimers visibly. |
| **2. Demo Customer Switcher (`/`)** | **BLOCKED / MISSING UI** | `user_402 — Ananya Kulkarni` is rendered as static text; clickable chips for `user_402`, `user_108`, and `user_315` are not yet implemented. |
| **3. Rapid Double-Clicks & Race Locks (`/`)** | **BLOCKED / MISSING UI** | Interactive action buttons (*Quick Order*, consent toggles, *Test Send Marketing SMS* / `Ctrl+Enter`, *Simulate 1-Year Retention Expiry*, *Erase My Data*) are not yet rendered. |
| **4. Edge-Case Inputs (Empty, Emoji `🇮🇳🔒`, XSS)** | **BLOCKED / NO INPUTS** | Zero `<input>`, `<textarea>`, or `<select>` elements exist on `/` or `/incidents` in the current foundation shell. |
| **5. `375×812` Mobile Overflow Audit (`/`, `/incidents`)** | **PARTIAL PASS** | `/` has `0` overflowing elements at `375×812`. `/incidents` wrapped cleanly on resize (`0` overflows, `375.33px` subpixel width) but overflowed (`653.33px`, 18 elements > `375px`) on direct navigation while already at `375×812`. |
| **6. Incident Route Parity (`/incidents`)** | **PARTIAL PASS (Foundation Shell)** | Renders rule `Bulk Read > 50 user rows`, exposure scope (`187 customers · severity high`), field badges (`email`, `phone`, `address`), user alert, and disclaimers; simulation buttons, `Esc` reset, and Regulator Draft are not yet implemented. |

---

## 2. Console, Page Errors & Network Audit

- **`console.error`:** `0` errors observed across all steps on `/` and `/incidents`.
- **Uncaught `pageerror`:** `0` exceptions observed.
- **Failed HTTP Responses (`status >= 400`):** `0` failed requests out of `41` tracked network requests.
- **Aborted / Cancelled Dev-Mode Requests (`status: 0` during client navigation):**
  - `GET http://localhost:3000/?_rsc=_mjR7ylJSLpkZcZ3` (`fetch`, `status: 0`)
  - `GET http://localhost:3000/_next/static/webpack/app/layout.94b9247433e80ea3.hot-update.js` (`script`, `status: 0`)
  - `GET http://localhost:3000/_next/static/webpack/webpack.94b9247433e80ea3.hot-update.js` (`script`, `status: 0`)

---

## 3. Detailed Findings & Reproduction Steps

### 3.1 Mandatory Disclaimers Check — PASS
Both required disclaimers are visibly rendered on `/` and `/incidents`:
1. `"Guidance tool only — does not certify legal compliance."` (top amber `role="note"` banner on both pages, and inline in `/incidents` exposure summary).
2. `"Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation."` (`<footer>` on both pages).

### 3.2 `375×812` Mobile Viewport Overflow Audit — PARTIAL PASS
- **`/` at `375×812`:**
  - `html` / `body` width: `360px` (375px viewport minus 15px scrollbar); `maxRight = 360px` across all 62 DOM elements.
  - Horizontal wheel scroll (`mouse.wheel(1000, 0)`): `0px` horizontal movement.
  - **Result:** `0` overflowing elements. Language toggle (`English` / `हिन्दी`) is not yet present.
- **`/incidents` at `375×812`:**
  - **Reproduction (Overflow on Direct Navigation):**
    1. Set viewport to `375×812` on `/`.
    2. Click `Incidents console` link to navigate directly to `/incidents`.
    3. Measure bounding boxes: `html` / `body` `width = 653.33px` (`maxRight = 653.33px`), with `18` DOM elements exceeding `375px` because the `<header>` (`Detect, Scope and Report Data Breaches` at `395.5px` + `Back to workstation` link at `183.71px`) remained side-by-side without wrapping.
  - **Comparison (Resize After Load):** Resizing to `375×812` after `/incidents` had loaded caused the header to wrap cleanly (`375.33px` DPI subpixel width, `0` overflowing elements).
  - **Recommendation (for Person C):** Ensure the `/incidents` `<header>` flex container wraps reliably on initial client-side navigation at `375px` (e.g., `flex-col sm:flex-row` or `min-w-0` on the heading block).

### 3.3 Missing Interactive Controls Blocking Full Stress Execution
The current `src/app/page.tsx` and `src/app/incidents/page.tsx` are Server Component foundation shells without interactive `"use client"` leaf components yet:
- **Missing on `/`:**
  - Demo customer switcher chips (`user_402`, `user_108`, `user_315`)
  - Language toggle (`English` / `हिन्दी`) & Web Speech API voice playback
  - *Quick Order* buttons & live active orders counter
  - Purpose-by-purpose consent toggles (`promotional_sms`, `order_delivery`, `click_analytics`)
  - *Test Send Marketing SMS* (`Ctrl/Cmd + Enter`), *Simulate 1-Year Retention Expiry*, and *Erase My Data* buttons
  - Live `sonner` toast feedback and interactive Tab 1 / Tab 2 switching
- **Missing on `/incidents`:**
  - *Simulate Bulk User Export Attack* and *Simulate Unauthorized Field Scrape* buttons
  - `Esc` key reset handler (`Escape` keypress produced no DOM change)
  - Separate Support Alert & copy-ready Regulator Incident Report Draft views
- **Missing on both routes:**
  - Any `<input>`, `<textarea>`, or `<select>` fields to exercise empty-string, emoji (`🇮🇳🔒`), and XSS (`<script>alert(1)</script>`, `"><img src=x onerror=alert(1)>`) sanitization.

---

## 4. Next QA Gate (Once Person B & Person C Wire Interactive Leaves)
Re-run D2 against live `"use client"` components to verify:
1. `AbortController` cancellation and `disabled={isLoading}` locks on rapid double-clicks.
2. Zero `alert()` execution and proper React text escaping on XSS/emoji inputs.
3. Re-test direct navigation to `/incidents` at `375×812` to confirm header wrapping without horizontal overflow.
