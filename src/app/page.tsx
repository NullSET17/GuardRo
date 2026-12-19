import Link from "next/link";
import { DEMO_SAMPLES, DISCLAIMERS, PRODUCTS } from "@/lib/mock-data";

/**
 * OWNER: Person C (layout/DOM/Tailwind) + Person B (event/state hooks only).
 * Foundation shell for the GuardRO Split Workstation. Interactive leaves will be added as
 * "use client" components under src/components/** — this page stays a Server Component.
 */
export default function WorkstationPage() {
  const primary = DEMO_SAMPLES[0];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-7xl min-w-0 flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">ShopBharat × GuardRO</p>
          <h1 className="text-xl font-semibold break-words md:text-2xl">Live Privacy Governance for ShopBharat</h1>
        </div>
        <nav className="flex flex-wrap gap-2">
          <Link
            href="/incidents"
            className="inline-flex min-h-11 min-w-11 items-center rounded-lg border border-border px-4 text-base transition-colors hover:bg-muted md:min-h-9 md:text-sm"
          >
            Incidents console
          </Link>
        </nav>
      </header>

      <p role="note" className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-sm break-words">
        {DISCLAIMERS.guidanceOnly}
      </p>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 lg:col-span-5">
          <h2 className="text-sm font-semibold">ShopBharat Storefront</h2>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {PRODUCTS.map((p) => (
              <li key={p.sku} className="min-w-0 rounded-xl border border-border p-3">
                <p className="text-sm font-medium break-words">{p.name}</p>
                <p className="font-mono text-sm text-muted-foreground">₹{p.priceInr.toLocaleString("en-IN")}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 lg:col-span-7">
          <h2 className="text-sm font-semibold">Tamper-Evident Hash Ledger</h2>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {primary?.label ?? "No customer"} · chain {primary?.snapshot.chainValid ? "VERIFIED" : "UNVERIFIED"}
          </p>
          <ol className="mt-3 flex flex-col gap-2">
            {(primary?.snapshot.ledger ?? []).map((e) => (
              <li key={e.id} className="min-w-0 rounded-lg border border-border p-2 font-mono text-xs break-all">
                <span className="text-primary">{e.eventType}</span> · {e.purpose ?? "-"} ·{" "}
                {e.previousHash.slice(0, 8)}… → {e.currentHash.slice(0, 8)}…
              </li>
            ))}
          </ol>
        </section>
      </div>

      <footer className="text-xs break-words text-muted-foreground">{DISCLAIMERS.scopeLimitation}</footer>
    </main>
  );
}
