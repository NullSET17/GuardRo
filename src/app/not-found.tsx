import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <section className="w-full max-w-md min-w-0 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm">
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">HTTP 404</p>
        <h1 className="mt-2 text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm break-words text-muted-foreground">
          This route does not exist. GuardRO has exactly two pages: the workstation and the incidents console.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 min-w-11 items-center rounded-lg bg-primary px-4 text-base font-medium text-primary-foreground transition-colors hover:opacity-90 md:min-h-9 md:text-sm"
          >
            Back to workstation
          </Link>
          <Link
            href="/incidents"
            className="inline-flex min-h-11 min-w-11 items-center rounded-lg border border-border px-4 text-base transition-colors hover:bg-muted md:min-h-9 md:text-sm"
          >
            Incidents console
          </Link>
        </div>
      </section>
    </main>
  );
}

