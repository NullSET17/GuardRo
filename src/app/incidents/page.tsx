import type { Metadata } from "next";
import Link from "next/link";
import { DISCLAIMERS, FALLBACK_INCIDENT } from "@/lib/mock-data";

export const metadata: Metadata = { title: "Incidents Console" };

/**
 * OWNER: Person C (layout) + Person B (hooks). Foundation shell for the GuardRO Breach
 * Detection, Scoping & Regulator Draft Console. Stays a Server Component.
 */
export default function IncidentsPage() {
  const incident = FALLBACK_INCIDENT;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-7xl min-w-0 flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">GuardRO · Incidents</p>
          <h1 className="text-xl font-semibold break-words md:text-2xl">Detect, Scope and Report Data Breaches</h1>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 min-w-11 items-center rounded-lg border border-border px-4 text-base transition-colors hover:bg-muted md:min-h-9 md:text-sm"
        >
          Back to workstation
        </Link>
      </header>

      <p role="note" className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-sm break-words">
        {DISCLAIMERS.guidanceOnly}
      </p>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 lg:col-span-5">
          <h2 className="text-sm font-semibold">Active anomaly rule</h2>
          <p className="mt-2 font-mono text-sm">{incident.rule}</p>
        </section>

        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 lg:col-span-7">
          <h2 className="text-sm font-semibold">Exposure scope (demo)</h2>
          <p className="mt-2 font-mono text-sm">
            {incident.exposedCustomerCount} customers · severity {incident.severity}
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {(incident.exposedFields ?? []).map((f) => (
              <li key={f} className="rounded-md border border-border px-2 py-1 font-mono text-xs">
                {f}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm break-words whitespace-pre-line text-muted-foreground">{incident.userAlert}</p>
        </section>
      </div>

      <footer className="text-xs break-words text-muted-foreground">{DISCLAIMERS.scopeLimitation}</footer>
    </main>
  );
}
