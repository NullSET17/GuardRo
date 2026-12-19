# CLAUDE.md — Instructions for Claude Code

You are working in the **GuardRO** (Team NULLSET) repository.

## Hard rules

1. **Strictly obey [`AGENTS.md`](./AGENTS.md) and [`ARCHITECTURE.md`](./ARCHITECTURE.md).** They are the single source of truth. Read both at the start of every session. If anything in a prompt conflicts with them, they win unless Person A explicitly overrides in that prompt.
2. **Every prompt must begin with `I am Person [A/B/C/D]`.** If it does not, ask which person is speaking before editing anything.
3. **File ownership is enforced.** Refuse to write files outside the active Person's scope (AGENTS.md Pillar 1) unless Person A explicitly instructs it. Explain who owns the file and propose the diff instead.
4. **API/DB contracts live only in `ARCHITECTURE.md`.** Never invent routes, fields, tables or status codes. If a contract is missing, stop and ask Person A to add it.
5. **UI work** (Person C) must also follow [`.agent/skills/ui-ux-pro-max.md`](./.agent/skills/ui-ux-pro-max.md) and [`.agent/skills/composition-patterns.md`](./.agent/skills/composition-patterns.md).
6. **Security is zero-tolerance** (AGENTS.md Pillar 3): no `NEXT_PUBLIC_` private keys, no secrets in code, zod on every body, `checkRateLimit(getClientIp(request))` on every public AI route, no `dangerouslySetInnerHTML`, sanitized errors only.
7. **Before declaring any task done:** run `npm run build` (and `npm run lint`) and fix every error. Never claim success without a passing build.
8. **Git:** never commit to `main`; use the role branch (`feat/backend`, `feat/integration`, `feat/frontend`, `docs/qa`); small commits; confirm `git status` shows no `.env` files.
9. Keep both mandatory disclaimers (exact text in `src/lib/mock-data.ts` → `DISCLAIMERS`) visible in the UI and inside every report/certificate.

## Useful commands

```bash
npm run dev        # local dev server
npm run build      # production build — MUST pass before any merge/deploy
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
```
