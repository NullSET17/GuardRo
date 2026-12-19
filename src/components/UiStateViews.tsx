"use client";

import { AlertCircle, RefreshCw, Sparkles } from "lucide-react";
import { DEMO_SAMPLES } from "@/lib/mock-data";
import type { CustomerId } from "@/types/domain";

const LOADING_STEPS = [
  "1. Postgres Lineage",
  "2. Storage Artifacts",
  "3. Hash Ledger",
] as const;

export function EmptyStatePanel({
  onSelectUser,
}: {
  onSelectUser: (userId: CustomerId) => void;
}) {
  return (
    <section className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-brand-primary/35 bg-surface-base p-8 text-center shadow-[0_4px_24px_rgba(47,28,106,0.04)]">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-lilac text-brand-primary">
        <Sparkles className="h-5 w-5" />
      </span>
      <div className="max-w-md">
        <h2 className="text-base font-bold text-brand-dark">Select a Demo Customer to Inspect</h2>
        <p className="mt-1 text-sm text-text-secondary">
          No governance records loaded yet. Choose one of the ShopBharat demo profiles below.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {DEMO_SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => onSelectUser(sample.id)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-primary/30 bg-brand-soft px-4 text-base font-semibold text-brand-dark transition-colors hover:bg-brand-lilac focus-visible:ring-2 focus-visible:ring-brand-primary md:min-h-9 md:text-sm"
          >
            <span className="font-mono text-xs text-brand-primary">{sample.id}</span>
            <span>{sample.snapshot.customer.fullName}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function SkeletonLoadingPanel() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-base p-4 lg:col-span-5">
        <div className="flex flex-wrap gap-1.5">
          {LOADING_STEPS.map((step, idx) => (
            <span
              key={step}
              className={`rounded-full px-2.5 py-1 font-mono text-xs font-semibold ${
                idx === 0
                  ? "bg-brand-primary text-white animate-pulse-subtle"
                  : "bg-brand-soft text-text-secondary"
              }`}
            >
              {step}
            </span>
          ))}
        </div>
        <div className="h-24 animate-pulse rounded-xl bg-brand-soft" />
        <div className="h-40 animate-pulse rounded-xl bg-brand-soft" />
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-base p-4 lg:col-span-7">
        <div className="h-10 animate-pulse rounded-xl bg-brand-soft" />
        <div className="h-56 animate-pulse rounded-xl bg-brand-soft" />
      </div>
    </div>
  );
}

export function ErrorStatePanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <section className="flex flex-col items-start gap-3 rounded-2xl border border-accent-danger/30 bg-accent-danger-bg p-5 lg:col-span-5">
        <div className="flex items-center gap-2 text-sm font-bold text-accent-danger">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Governance Sync Failed</span>
        </div>
        <p className="text-sm text-text-primary break-words">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-primary px-4 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-2 focus-visible:ring-brand-primary md:min-h-9 md:text-sm"
        >
          <RefreshCw className="h-4 w-4 shrink-0" />
          <span>Retry</span>
        </button>
      </section>
      <section className="flex items-center justify-center rounded-2xl border border-border-subtle bg-surface-base p-6 text-sm text-text-secondary lg:col-span-7">
        Telemetry paused until connection is restored.
      </section>
    </div>
  );
}
