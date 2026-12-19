---
name: ui-ux-pro-max
description: Mandatory visual, layout, ergonomics and UI-state rules for GuardRO (Person C, and anyone touching src/components/**, page.tsx, layout.tsx or globals.css). Load before any UI work.
---

# UI/UX Pro Max — GuardRO Visual Constitution

Applies to: `src/components/**`, `src/app/**/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/lib/mock-data.ts`.
Also obey `AGENTS.md` (ownership, security) and `.agent/skills/composition-patterns.md`.

## 1. Reference-Driven Ingestion

- When Person C pastes a **Magic UI, v0, Aceternity, or React Bits** link / CLI command / code, treat it as the **visual source of truth**.
- Place ingested components cleanly in `src/components/` (e.g. `src/components/ui/<name>.tsx` for primitives, `src/components/<feature>/<name>.tsx` for composites). Strip unused props/variants and demo code; keep each file < 200 lines.
- **Sync dark/light polarity** in `layout.tsx` (`<html className="dark">`, sonner `theme`) **and** `globals.css` (`:root` / `.dark` token blocks) so the reference and the app agree.
- **Register custom Tailwind v4 `@keyframes` inside `@theme` in `globals.css`** (with a matching `--animate-*` token). Never put keyframes in component files or a `tailwind.config.*`.
- If an ingested snippet needs a new npm package, ask **Person A** to install it (Person C never edits `package.json`).
- **If no reference is pasted, default cleanly to shadcn/ui semantic tokens** (`bg-background`, `bg-card`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-destructive`…) **with one high-contrast primary accent.**

## 2. Strict 60-30-10 Color & Contrast

- **60%** dominant canvas (`bg-background`) with the chosen texture (current: subtle dot grid in `globals.css`).
- **30%** elevated Bento surfaces (`bg-card`) with crisp **1px–2px borders** (`border` / `border-2 border-border`).
- **10%** single focal accent (`primary`) — reserved for the one primary action per pane, active states and the hash-chain verified badge. `destructive` only for errors/blocked/erase.
- **Minimum 14px (`text-sm`) readable body text.** `text-xs` only for `font-mono` telemetry labels/metadata. Maintain WCAG AA contrast.

## 3. Desktop Workstation Ergonomics (`md:` / `lg:`)

- **12-column split workspace:** `grid lg:grid-cols-12` with **`lg:col-span-5` inputs left** and **`lg:col-span-7` outputs right**, inside **`max-w-7xl`**, primary controls **above the fold**.
- **Compact desktop control density:** `md:min-h-9 md:text-sm` on buttons/inputs.
- **Keyboard shortcuts:** **Ctrl/Cmd + Enter** = submit primary action (on `/`: *Test Send Marketing SMS*), **Esc** = reset (on `/incidents`: reset simulation). Show `<kbd>` badges next to the controls (e.g. `<kbd>Ctrl</kbd>+<kbd>Enter</kbd>`, `<kbd>Esc</kbd>`). Detect macOS to render `⌘`. Shortcuts must respect `disabled={isLoading}`.
- **Crisp pointer hover transitions:** `transition-colors` / `transition-[transform,opacity]` 150–200ms, visible `focus-visible:ring-2 ring-ring`.

## 4. Mobile-First Ergonomics (< 768px)

- **Minimum 44px × 44px touch targets** (`min-h-11 min-w-11`) with **`gap-2`** spacing.
- Inputs use **`text-base md:text-sm`** (16px on mobile) to prevent browser auto-zoom.
- Page roots use **`min-h-dvh`** viewport height.
- Charts wrap in recharts **`<ResponsiveContainer>`**.
- **`min-w-0` + `break-words`** (and `break-all` for hashes) on flex/grid children to **prevent horizontal scrolling down to 375px** width.

## 5. Zero Broken Links & 4 Mandatory UI States

- **Open directly into the core utility** with a **<= 8-word headline** (no marketing hero, no splash).
- **Zero dead `#` nav links or non-functional buttons.** Every button does something real (or is removed). Only routes: `/`, `/incidents`.
- Display **`font-mono` live execution telemetry** (latency ms / confidence / `source: gemini|fallback` / chain status).
- Use **recharts ONLY for genuine numerical metrics** (e.g. exposed-records count, ledger events over time). Never decorative charts.
- Every data panel implements all four states:
  1. **Empty state** with **3 clickable demo chips** from `mock-data.ts` (`DEMO_SAMPLES` → `user_402`, `user_108`, `user_315`).
  2. **Layout-matched Skeleton loading** with **step pills** (e.g. `Validating → Writing Postgres → Hashing ledger`). **No bare spinners.** Use `animate-shimmer`.
  3. **Populated state** with **one-click copy + `sonner` toast** (hashes, regulator draft, certificate JSON).
  4. **Non-blocking `sonner` Error toast with a Retry trigger**, plus **automatic offline/network-drop fallback** to `mock-data.ts` (labelled "Demo data").

## 6. GuardRO-specific UI checklist

- Top bar: ShopBharat + GuardRO brand, customer switcher (`user_402 — Ananya Kulkarni` + 3 demo chips), `English` / `हिन्दी` toggle, `font-mono` SHA-256 chain badge, persistent **Guidance-Only** banner.
- `/` left (`lg:col-span-5`): 3-product storefront strip with **Quick Order** + live orders badge → bilingual point-by-point consent cards with Web Speech voice button (`speechSynthesis`, `lang="hi-IN"`/`"en-IN"`, feature-detect) + toggles → Action & Rights bar (*Test Send Marketing SMS* `Ctrl/Cmd+Enter`, *Simulate 1-Year Retention Expiry*, *Erase My Data* with confirm).
- `/` right (`lg:col-span-7`): Tab 1 Hash Ledger (`previous_hash → current_hash`, copy + toast); Tab 2 2-Layer Lineage & Erasure Proof (Layer 1/2 status, intact orders count, download certificate, scope-limitation disclosure).
- `/incidents` left: anomaly rule card `Bulk Read > 50 user rows`, two simulate buttons, `Esc` reset, history feed. Right: blast radius (count + field badges), Plain-Language User & Support Alert, copy-ready Regulator Incident Report Draft.
- Both disclaimers visible on both pages (exact strings from `DISCLAIMERS`).
- Render AI/user text as plain text (`whitespace-pre-line`); **never `dangerouslySetInnerHTML`**.
