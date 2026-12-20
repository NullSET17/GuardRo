"use client";

import { useEffect, useState } from "react";
import { Send, Clock, Trash2 } from "lucide-react";

interface ActionRightsBarProps {
  isLoading: boolean;
  isErased: boolean;
  onTestMarketingSms: () => void;
  onSimulateRetention: () => void;
  onEraseData: () => void;
}

export function ActionRightsBar({
  isLoading,
  isErased,
  onTestMarketingSms,
  onSimulateRetention,
  onEraseData,
}: ActionRightsBarProps) {
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isLoading) {
        e.preventDefault();
        onTestMarketingSms();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLoading, onTestMarketingSms]);

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)]">
      <h2 className="text-sm font-bold text-brand-dark">Middleware Enforcement & Data Rights</h2>
      <p className="mt-0.5 text-xs text-text-secondary">
        Test live GuardRO policy enforcement or exercise DPDP erasure rights.
      </p>

      <div className="mt-3 flex flex-col gap-2.5">
        <button
          type="button"
          disabled={isLoading}
          onClick={onTestMarketingSms}
          className="inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl bg-brand-primary px-4 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm"
        >
          <span className="inline-flex items-center gap-2">
            <Send className="h-4 w-4 shrink-0" />
            <span>Test Send Marketing SMS</span>
          </span>
          <kbd className="hidden rounded bg-white/20 px-2 py-0.5 font-mono text-xs sm:inline-block">
            {isMac ? "⌘" : "Ctrl"}+Enter
          </kbd>
        </button>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={onSimulateRetention}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-brand-soft px-3.5 text-base font-semibold text-brand-dark transition-colors hover:bg-brand-lilac focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm"
          >
            <Clock className="h-4 w-4 shrink-0 text-brand-primary" />
            <span>Simulate 1-Year Retention Expiry</span>
          </button>

          <button
            type="button"
            disabled={isLoading || isErased}
            onClick={onEraseData}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-accent-danger/30 bg-accent-danger-bg px-3.5 text-base font-semibold text-accent-danger transition-colors hover:bg-accent-danger/15 focus-visible:ring-2 focus-visible:ring-accent-danger disabled:opacity-50 md:min-h-9 md:text-sm"
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>{isErased ? "PII Anonymized" : "Erase My Data"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}

