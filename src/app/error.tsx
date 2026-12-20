"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Global React Error Boundary — the app never white-screens.
 * Never render error.message / stack to users (Pillar 3.7); only the opaque digest.
 */
export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GuardRO] route error boundary:", error.digest ?? "no-digest");
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <section
        role="alert"
        className="w-full max-w-md min-w-0 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm"
      >
        <p className="font-mono text-xs uppercase tracking-wider text-destructive">Runtime fault contained</p>
        <h1 className="mt-2 text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm break-words text-muted-foreground">
          GuardRO caught an unexpected error. Your data is safe. Try again to reload this view.
        </p>
        {error.digest ? (
          <p className="mt-3 font-mono text-xs break-all text-muted-foreground">ref: {error.digest}</p>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => reset()}
            className="min-h-11 min-w-11 rounded-lg bg-primary px-4 text-base font-medium text-primary-foreground transition-colors hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-9 md:text-sm"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 min-w-11 items-center rounded-lg border border-border px-4 text-base transition-colors hover:bg-muted md:min-h-9 md:text-sm"
          >
            Go to workstation
          </Link>
        </div>
      </section>
    </main>
  );
}

