---
name: composition-patterns
description: Component architecture rules for GuardRO — file size limits, Server vs Client boundaries, data-fetching patterns and folder layout. Load before creating or refactoring any React component or page.
---

# Composition Patterns — GuardRO

## 1. Hard rules

1. **Modular components under 200 lines each.** If a file approaches 200 lines, split it (sub-components, hooks, or constants).
2. **Strict Server vs. Client component separation.** Pages and `layout.tsx` are **Server Components**. **`"use client"` only on interactive leaf nodes** (buttons, toggles, tabs, forms, voice playback, copy buttons, shortcut listeners). Never put `"use client"` on a page, a layout, or a pure presentational wrapper.
3. **No raw fetch loops inside `useEffect`.** Data loading happens through event handlers or a single guarded hook that uses `apiRequest()` with an `AbortController` aborted in cleanup and stable dependencies.

## 2. Folder layout

```
src/
  app/                      # routes (Server Components) — only / and /incidents
    api/**                  # Person A — route handlers
    incidents/page.tsx
    page.tsx
    layout.tsx  globals.css  error.tsx  not-found.tsx
  components/
    ui/                     # primitives (button, card, badge, kbd, skeleton, tabs) — shadcn-style
    workstation/            # / panes: storefront-strip, consent-card, rights-bar, ledger-tab, lineage-tab, top-bar
    incidents/              # /incidents panes: anomaly-simulator, incident-feed, exposure-scope, report-drafts
    shared/                 # disclaimer-banner, demo-chips, copy-button, step-pills, telemetry-readout
  hooks/                    # Person B — useGovernance, useQuickOrder, useShortcut (client-only)
  lib/
    api-client.ts           # Person B
    mock-data.ts            # Person C
    rate-limit.ts  server/  # Person A (server-only)
  types/                    # Person B
```

> `src/hooks/**` is owned by **Person B** (event/state wiring) per AGENTS.md Pillar 1 clarifications.

## 3. Patterns

**Server shell → client leaf**

```tsx
// src/app/page.tsx (Server Component)
import { DEMO_SAMPLES } from "@/lib/mock-data";
import { LedgerTab } from "@/components/workstation/ledger-tab"; // "use client" inside
export default function Page() {
  return <LedgerTab initial={DEMO_SAMPLES[0]?.snapshot ?? null} />;
}
```

**Guarded effect (only when unavoidable)**

```tsx
useEffect(() => {
  const controller = new AbortController();
  void apiRequest<GovernanceSnapshot>(`/api/governance/${userId}`, { signal: controller.signal })
    .then((res) => { if (!controller.signal.aborted) setSnapshot(res.data ?? fallbackFor(userId)); });
  return () => controller.abort();
}, [userId]); // primitive, stable dependency only
```

**Mutation lock**

```tsx
const [isLoading, setIsLoading] = useState(false);
const inFlight = useRef<AbortController | null>(null);
async function onQuickOrder(sku: ProductSku) {
  if (isLoading) return;
  inFlight.current?.abort();
  inFlight.current = new AbortController();
  setIsLoading(true);
  const res = await apiRequest<QuickOrderResult>("/api/orders/quick", {
    body: { userId, sku, idempotencyKey: keyRef.current }, signal: inFlight.current.signal,
  });
  setIsLoading(false);
  if (!res.success) toast.error(res.error ?? "Order failed", { action: { label: "Retry", onClick: () => void onQuickOrder(sku) } });
}
// <button disabled={isLoading} ...>
```

## 4. Props & typing

- Props typed from `src/types/**`; no `any`; prefer `readonly` arrays.
- Presentational components receive data + callbacks; they never import `api-client.ts`.
- Null-safe rendering everywhere: `snapshot?.ledger ?? []`.
- Keys are stable ids (`entry.id`, `product.sku`), never array indexes for dynamic lists.
- Text from users/AI is rendered as children (auto-escaped); never `dangerouslySetInnerHTML`.
