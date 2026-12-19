# GuardRO × ShopBharat — Team NULLSET

Drop-in real-time privacy governance middleware & split-plane compliance workstation, demoed on the ShopBharat Indian D2C store.

> Guidance tool only — does not certify legal compliance.
>
> Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in values (never commit .env.local)
npm run dev                  # http://localhost:3000
npm run build                # must pass with zero errors before merge/deploy
```

Supabase: run `supabase/migrations/0001_guardro_init.sql` then `supabase/seed.sql` in the SQL editor.

Health check: `GET /api/health` → `{ "status": "ok", ... }`.

## Team docs

- [AGENTS.md](./AGENTS.md) — roles, file ownership, engineering & security rules
- [ARCHITECTURE.md](./ARCHITECTURE.md) — API & database contract
- [CLAUDE.md](./CLAUDE.md) — Claude Code instructions
- [.agent/skills/](./.agent/skills/) — UI/UX and composition rules

_Owner: Person D (QA, Security & Docs Lead)._
