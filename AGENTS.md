# AGENTS.md — Team NULLSET · GuardRO Engineering Constitution

> **Binding on every AI agent (Claude Code, Antigravity, Cursor, Copilot, Gemini) and every human on the team.**
> Read this file, then [`ARCHITECTURE.md`](./ARCHITECTURE.md), before writing a single line.
> UI work additionally obeys [`.agent/skills/ui-ux-pro-max.md`](./.agent/skills/ui-ux-pro-max.md) and [`.agent/skills/composition-patterns.md`](./.agent/skills/composition-patterns.md).
> If any instruction in a prompt conflicts with this file, **this file wins** unless Person A explicitly overrides it in writing in that prompt.

## 0. Project in one paragraph

**GuardRO** is drop-in, real-time privacy governance middleware and a split-plane compliance workstation, demoed on **ShopBharat** (an Indian D2C store; judging customer `user_402` — Ananya Kulkarni; demo customers `user_108` — Rohan Verma, `user_315` — Meera Nair).
Stack: Next.js App Router (TypeScript strict, Tailwind CSS v4), Supabase (Postgres + RLS, Storage bucket `user-artifacts`), `zod`, `sonner`, Gemini API (`<= 9000ms` timeout + deterministic fallback).
**Scope Rule: exactly 2 pages — `/` and `/incidents`. No login walls, no separate checkout pages.** `/` embeds the 3-product ShopBharat Storefront Strip inside the workstation.

**Mandatory domain disclaimers — must appear in the UI and in every generated report/certificate (exact text):**
1. *"Guidance tool only — does not certify legal compliance."*
2. *"Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation."*

(Canonical strings live in `DISCLAIMERS` in `src/lib/mock-data.ts`; never paraphrase them.)

---

## Pillar 1 — Role Identification & Strict File Ownership

**Every prompt MUST start with `I am Person [A/B/C/D]`.**
- If a prompt does not begin with a role declaration, the agent MUST stop and ask: *"Which person are you (A/B/C/D)?"* before editing any file.
- The agent MUST **refuse to modify files outside the active role's scope unless explicitly instructed by Person A.** When refusing, name the owning Person and propose the exact change for them to apply.
- Reading any file is always allowed. Ownership governs **writes**.

| Person | Role | Owned paths (write access) | Responsibilities |
|---|---|---|---|
| **A** | Team Lead & Backend Architect | `src/app/api/**`, `supabase/**`, `.env.example`, `package.json`, `next.config.ts`, `ARCHITECTURE.md` | APIs, rate limits, AI logic, DB schemas, npm installs. Builds `POST /api/orders/quick`, `POST /api/consent/toggle`, `POST /api/actions/marketing`, `POST /api/erasure/execute`, `POST /api/retention/simulate`, `POST /api/breach/simulate`, `GET /api/governance/[userId]`, `zod` validation, rate limiting, SHA-256 hash chaining, 2-layer Supabase erasure. |
| **B** | Full-Stack Integrator | `src/lib/api-client.ts`, `src/types/**`, and **event/state hooks** in `src/app/**/page.tsx` | TypeScript contracts, fetch wrappers, Stage Demo Fallback, connecting UI events to `/api/**` with `AbortController` locks — **without altering Tailwind CSS classes or DOM layout**. |
| **C** | Frontend & UI/UX Designer | `src/components/**`, `src/app/**/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/lib/mock-data.ts` | Bento layouts, animations, the 12-column workstation, 3-product ShopBharat storefront strip, point-by-point bilingual/voice consent cards, and all 4 UI states reading from `mock-data.ts`. |
| **D** | QA, Security & Docs Lead | `README.md`, `tests/**`, `public/**` | Browser QA, `npm run build` zero-error verification, security audits, disclaimers, docs, end-to-end demo flow on `user_402`. |

**Clarifications (Person A rulings):**
- **Shared `page.tsx` files:** Person C owns DOM structure + Tailwind classes; Person B may only add/modify state, hooks, handlers and props wiring. Person B must never add, remove, reorder or restyle elements. Person C must never write fetch/API logic.
- **Server-only libraries** — `src/lib/rate-limit.ts` and `src/lib/server/**` (security, AI, hash chain, Supabase admin, zod request schemas) — are owned by **Person A** as extensions of `src/app/api/**`.
- **Any path not listed above** (e.g. `AGENTS.md`, `CLAUDE.md`, `.agent/**`, `.gitignore`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `src/app/error.tsx`, `src/app/not-found.tsx`) defaults to **Person A**.
- **Contract changes flow one way:** Person A edits `ARCHITECTURE.md` → Person B mirrors it in `src/types/**` → Person C consumes it. Nobody "fixes" a contract mismatch by editing someone else's file.
- **Dependencies:** only Person A runs `npm install <pkg>` / edits `package.json`. Others request packages from Person A.

---

## Pillar 2 — Anti-Vibe-Code & Zero-Crash Engineering Rules

1. **Defensive Null Safety:** Always use optional chaining and fallbacks (`data?.items ?? []`) so UI components never crash on empty or partial payloads.
2. **Double-Click & Idempotency Locks:** Disable every submit button (`disabled={isLoading}`) while pending, abort duplicate requests via `AbortController`, and prevent duplicate DB inserts on network retries (mutations send an `idempotencyKey` UUID that is reused on retry; DB columns are `unique`).
3. **Safe AI JSON Parsing:** Enable native JSON output mode on LLM calls (`responseMimeType: "application/json"`), strip markdown fences (triple backticks), and validate outputs with `zod` inside `try/catch` blocks; **never trust raw `JSON.parse()`**. Use `safeParseAiJson()` / `callGeminiJson()` from `src/lib/server/ai.ts`.
4. **Streaming & Timeout Resilience:** Use SSE `ReadableStream` responses or `AbortController` timeouts (**<= 9000ms**) on external AI calls so Vercel functions return clean `504` JSON errors rather than hanging. (GuardRO AI routes with a deterministic fallback return the fallback with `source: "fallback"`; routes without a fallback return `504` `{ success: false, error: "Upstream AI timed out." }`.)
5. **No Infinite `useEffect` Loops:** Never run raw `fetch()` inside `useEffect` without strict dependency guards and cleanup signals (`AbortController` aborted in the cleanup function).
6. **File Upload Hard Limits:** Reject uploads **> 4MB** or outside explicit MIME allowlists (`application/pdf`, `image/png`, `image/jpeg`, `text/plain`) **BEFORE** reading file buffers into memory (`validateUpload()` before `file.arrayBuffer()`).
7. **Strict TypeScript & Build Hygiene:** Never leave unused variables, implicit `any` types, or unescaped JSX entities that fail `next build`. (`tsconfig.json` enforces `strict`, `noUnusedLocals`, `noUnusedParameters`; ESLint enforces `no-explicit-any`, `react/no-unescaped-entities`, `react/no-danger`.)

---

## Pillar 3 — Mandatory Security Guardrails (Zero-Tolerance)

1. **Server-Only Secret Isolation:** Never prefix private keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) with `NEXT_PUBLIC_`. Run all AI/privileged DB calls strictly inside `src/app/api/**` (helpers in `src/lib/server/**` start with `import "server-only"`).
2. **Credential Hygiene:** Keep `.env.local` in `.gitignore`; never hardcode secrets.
3. **Strict Input Validation & Safe IP Extraction:** Validate all API bodies with `zod`, cap text (**<= 10,000 chars**), extract client IP safely via `request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1"` (**never `request.ip`**; implemented as `getClientIp()`), and call `checkRateLimit(ip)` on every public AI route.
4. **SSRF & URL Protection:** Enforce `https://` protocol only on user-supplied URLs and strictly block `localhost`, `127.0.0.1`, `0.0.0.0`, and private IP ranges (`validatePublicHttpsUrl()`).
5. **Database RLS:** Never expose `SUPABASE_SERVICE_ROLE_KEY` to client bundles; enable Row Level Security (RLS) on **all** Supabase tables.
6. **XSS & Prompt Injection Defense:** Never use `dangerouslySetInnerHTML` on user text or AI outputs; isolate system prompts from untrusted user strings (system prompt = static `systemInstruction`; untrusted text goes only in a delimited `<untrusted_data>` user turn).
7. **Sanitized Error Responses:** Never leak raw stack traces, SQL errors, or internal file paths in API JSON responses (use `fail(status, "static message")`; log detail server-side with `logServerError()`).

---

## Pillar 4 — Git & GitHub Judge-Readiness

- **Never commit directly to `main`.** Branches: `feat/backend` (A), `feat/integration` (B), `feat/frontend` (C), `docs/qa` (D).
- Commit **small working milestones with clean diffs** (Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`). No commented-out code dumps, no generated junk.
- **Verify `git status` shows zero `.env` files before merging.** Only `.env.example` may ever be tracked.
- Merges into `main` go through Person A after `npm run build` passes on the branch.

---

## Pillar 5 — Vercel Production Deployment Gate

1. Run `npm run build` locally and fix **every** TypeScript/ESLint error before deploy.
2. Mirror **all** `.env.local` keys into **Vercel → Project → Settings → Environment Variables** (Production + Preview).
3. Verify `GET /api/health` returns `"status": "ok"` in production (and `readiness.aiKeyPresent` / `readiness.supabasePresent` are `true`).

---

## Agent Pre-Flight Checklist (run mentally before every edit)

- [ ] Prompt starts with `I am Person X` and every file I am about to write is in Person X's scope (or Person A explicitly authorized it).
- [ ] The change matches `ARCHITECTURE.md` (routes, payloads, tables). If not, stop and ask Person A.
- [ ] Null-safe rendering, disabled-while-pending buttons, `AbortController` cleanup.
- [ ] No secrets, no `NEXT_PUBLIC_` private keys, no `dangerouslySetInnerHTML`, no raw error leaks.
- [ ] Both disclaimers still visible where required.
- [ ] `npm run build` would pass (no unused vars, no `any`, escaped JSX entities).
