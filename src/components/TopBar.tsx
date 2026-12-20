"use client";

import Link from "next/link";
import { ShieldCheck, ShieldAlert, AlertTriangle, Languages } from "lucide-react";
import { DEMO_SAMPLES, DISCLAIMERS } from "@/lib/mock-data";
import type { CustomerId } from "@/types/domain";

export type Language = "en" | "hi" | "kn";

interface TopBarProps {
  activeUserId: CustomerId | null;
  onSelectUser: (userId: CustomerId) => void;
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  chainValid: boolean;
  isLoading?: boolean;
  isDemoFallback?: boolean;
}

export function TopBar({
  activeUserId,
  onSelectUser,
  language,
  onToggleLanguage,
  chainValid,
  isLoading = false,
  isDemoFallback = false,
}: TopBarProps) {
  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)]">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-lilac px-2.5 py-1 font-mono text-xs font-semibold text-brand-dark">
              NammaCart × GuardRO
            </span>
            {isDemoFallback && (
              <span className="rounded-full bg-accent-warning-bg px-2.5 py-0.5 font-mono text-xs font-medium text-accent-warning">
                Demo data
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-brand-dark break-words md:text-2xl">
            Real-Time Privacy Governance Workstation
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* SHA-256 Chain Badge */}
          <div
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 font-mono text-xs font-semibold md:min-h-9 ${
              chainValid
                ? "border-accent-success/30 bg-accent-success-bg text-accent-success"
                : "border-accent-danger/30 bg-accent-danger-bg text-accent-danger"
            }`}
          >
            {chainValid ? (
              <ShieldCheck className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span>SHA-256: {chainValid ? "VERIFIED" : "BROKEN"}</span>
          </div>

          {/* Language Toggle */}
          <div
            role="group"
            aria-label="Language selector"
            className="inline-flex rounded-xl border border-border-subtle bg-brand-soft p-1"
          >
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onToggleLanguage("en")}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-base font-medium transition-colors md:min-h-9 md:text-sm ${
                language === "en"
                  ? "bg-brand-primary text-white shadow-xs"
                  : "text-text-secondary hover:text-brand-dark"
              }`}
            >
              <Languages className="h-4 w-4 shrink-0" />
              English
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onToggleLanguage("hi")}
              className={`inline-flex min-h-11 items-center rounded-lg px-3 text-base font-medium transition-colors md:min-h-9 md:text-sm ${
                language === "hi"
                  ? "bg-brand-primary text-white shadow-xs"
                  : "text-text-secondary hover:text-brand-dark"
              }`}
            >
              हिन्दी
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onToggleLanguage("kn")}
              className={`inline-flex min-h-11 items-center rounded-lg px-3 text-base font-medium transition-colors md:min-h-9 md:text-sm ${
                language === "kn"
                  ? "bg-brand-primary text-white shadow-xs"
                  : "text-text-secondary hover:text-brand-dark"
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>

          {/* Incidents Console Nav */}
          <Link
            href="/incidents"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-brand-primary/30 bg-brand-soft px-4 text-base font-semibold text-brand-primary transition-colors hover:bg-brand-lilac focus-visible:ring-2 focus-visible:ring-brand-primary md:min-h-9 md:text-sm"
          >
            Incidents Console
          </Link>
        </div>
      </header>

      {/* Customer Switcher & Demo Chips */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-surface-base px-4 py-3 shadow-[0_4px_24px_rgba(47,28,106,0.04)]">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Active Customer
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {DEMO_SAMPLES.map((sample) => {
            const isActive = activeUserId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                disabled={isLoading}
                onClick={() => onSelectUser(sample.id)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-base font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm ${
                  isActive
                    ? "border-brand-primary bg-brand-lilac text-brand-dark"
                    : "border-border-subtle bg-surface-base text-text-secondary hover:bg-brand-soft"
                }`}
              >
                <span className="font-mono text-xs font-semibold">{sample.id}</span>
                <span>{sample.snapshot.customer.fullName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Persistent Guidance-Only & Scope Disclaimer Banner */}
      <div
        role="note"
        className="flex flex-col gap-1 rounded-xl border border-accent-warning/40 bg-accent-warning-bg px-4 py-2.5 text-sm text-text-primary sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2 font-medium">
          <AlertTriangle className="h-4 w-4 shrink-0 text-accent-warning" />
          <span>{DISCLAIMERS.guidanceOnly}</span>
        </div>
        <span className="text-xs text-text-secondary">{DISCLAIMERS.scopeLimitation}</span>
      </div>
    </div>
  );
}

