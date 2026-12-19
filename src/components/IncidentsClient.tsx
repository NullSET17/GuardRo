"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Copy, ShieldAlert, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { DISCLAIMERS, FALLBACK_INCIDENT, resolveUiState } from "@/lib/mock-data";
import type { BreachIncident } from "@/types/domain";
import { ErrorStatePanel, SkeletonLoadingPanel } from "./UiStateViews";
import { ExportControls } from "./ExportControls";

export function IncidentsClient() {
  const [incident, setIncident] = useState<BreachIncident | null>(FALLBACK_INCIDENT);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const uiState = resolveUiState({ isLoading, error, hasData: incident !== null });

  const simulateBreach = (scenario: "bulk_export" | "unauthorized_scrape") => {
    setIsLoading(true);
    setError(null);
    setTimeout(() => {
      const rows = scenario === "bulk_export" ? 500 : 187;
      setIncident({
        ...FALLBACK_INCIDENT,
        id: `INC-${Math.floor(1000 + Math.random() * 9000)}`,
        scenario,
        rowsRead: rows,
        exposedCustomerCount: rows,
        severity: scenario === "bulk_export" ? "critical" : "high",
        detectedAt: new Date().toISOString(),
      });
      setIsLoading(false);
      toast.warning(`Simulated ${scenario === "bulk_export" ? "Bulk User Export" : "Unauthorized Field Scrape"}`);
    }, 300);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isLoading) {
        e.preventDefault();
        simulateBreach("bulk_export");
        return;
      }
      if (e.key === "Escape" && !isLoading && !isInput) {
        setIncident(FALLBACK_INCIDENT);
        setError(null);
        toast.info("Reset simulation to baseline");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLoading]);

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Failed to copy ${label}`);
    }
  };

  const chartData = incident
    ? (incident.exposedFields ?? []).map((field) => ({
        field,
        rows: incident.exposedCustomerCount,
      }))
    : [];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-7xl min-w-0 flex-col gap-5 px-4 py-4 sm:px-6 md:py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)]">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold text-brand-primary">GuardRO · Incidents</p>
          <h1 className="text-xl font-bold text-brand-dark break-words md:text-2xl">
            Breach Detection, Scoping & Regulator Draft Console
          </h1>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 min-w-11 items-center rounded-xl border border-brand-primary/30 bg-brand-soft px-4 text-base font-semibold text-brand-primary transition-colors hover:bg-brand-lilac md:min-h-9 md:text-sm"
        >
          Back to Workstation
        </Link>
      </header>

      <div role="note" className="flex items-center gap-2 rounded-xl border border-accent-warning/40 bg-accent-warning-bg px-4 py-2.5 text-sm font-medium">
        <AlertTriangle className="h-4 w-4 shrink-0 text-accent-warning" />
        <span>{DISCLAIMERS.guidanceOnly}</span>
      </div>

      {uiState === "loading" && <SkeletonLoadingPanel />}
      {uiState === "error" && (
        <ErrorStatePanel
          message={error ?? "Failed to load incident console."}
          onRetry={() => {
            setError(null);
            setIncident(FALLBACK_INCIDENT);
          }}
        />
      )}
      {uiState === "populated" && incident && (
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:gap-6">
          <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)] lg:col-span-5">
            <div className="rounded-xl border border-brand-primary/30 bg-brand-soft p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary">
                <ShieldAlert className="h-4 w-4" />
                <span>Active Anomaly Rule</span>
              </div>
              <p className="mt-1 font-mono text-sm font-bold text-brand-dark">{incident.rule}</p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => simulateBreach("bulk_export")}
                className="inline-flex min-h-11 items-center justify-between gap-2 rounded-xl bg-brand-primary px-4 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover disabled:opacity-50 md:min-h-9 md:text-sm"
              >
                <span>Simulate Bulk User Export Attack</span>
                <kbd className="hidden rounded bg-white/20 px-2 py-0.5 font-mono text-xs lg:inline-flex">
                  Ctrl+Enter
                </kbd>
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => simulateBreach("unauthorized_scrape")}
                className="min-h-11 rounded-xl border border-accent-danger/30 bg-accent-danger-bg px-4 text-base font-semibold text-accent-danger transition-colors hover:bg-accent-danger/15 disabled:opacity-50 md:min-h-9 md:text-sm"
              >
                Simulate Unauthorized Field Scrape
              </button>
              <button
                type="button"
                onClick={() => setIncident(FALLBACK_INCIDENT)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-muted px-4 text-base font-medium text-text-secondary hover:text-brand-dark md:min-h-9 md:text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
                <kbd className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-xs">Esc</kbd>
              </button>
            </div>
          </section>

          <motion.section
            key={incident.id}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)] lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-brand-dark">Exposure Scope & Dual Outputs</h2>
                <span className="rounded-full bg-accent-danger-bg px-2.5 py-0.5 font-mono text-xs font-semibold text-accent-danger uppercase">
                  {incident.severity}
                </span>
                <span className="rounded-full bg-brand-lilac px-2.5 py-0.5 font-mono text-xs font-semibold text-brand-dark">
                  {incident.exposedCustomerCount} users
                </span>
                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-mono text-xs text-text-secondary">
                  {incident.source} · {incident.latencyMs}ms
                </span>
              </div>
              <ExportControls
                filenameBase={`guardro-incident-${incident.id}`}
                markdownContent={[
                  `# GuardRO Incident Report — ${incident.id}`,
                  `- Rule: ${incident.rule}`,
                  `- Severity: ${incident.severity.toUpperCase()}`,
                  `- Exposed Users: ${incident.exposedCustomerCount}`,
                  `- Exposed Fields: ${(incident.exposedFields ?? []).join(", ")}`,
                  "",
                  "## Plain-Language User & Support Alert",
                  incident.userAlert,
                  "",
                  "## Regulator Incident Report Draft",
                  incident.regulatorDraft,
                  "",
                  `> ${DISCLAIMERS.guidanceOnly}`,
                  `> ${DISCLAIMERS.scopeLimitation}`,
                ].join("\n")}
                jsonPayload={{
                  incidentId: incident.id,
                  rule: incident.rule,
                  severity: incident.severity,
                  exposedCustomerCount: incident.exposedCustomerCount,
                  exposedFields: incident.exposedFields,
                  userAlert: incident.userAlert,
                  regulatorDraft: incident.regulatorDraft,
                  disclaimers: [DISCLAIMERS.guidanceOnly, DISCLAIMERS.scopeLimitation],
                }}
              />
            </div>

            {chartData.length > 0 && (
              <div className="h-36 w-full rounded-xl border border-border-subtle bg-surface-muted p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="field" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="rows" fill="#673de6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="rounded-xl border border-border-subtle bg-surface-muted p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-dark">
                  Plain-Language User & Support Alert
                </h3>
                <button
                  type="button"
                  onClick={() => copyText("User Alert", incident.userAlert)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border-subtle bg-surface-base px-2.5 font-mono text-xs text-text-secondary hover:text-brand-primary"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
              </div>
              <p className="mt-2 text-sm text-text-primary whitespace-pre-line break-words">{incident.userAlert}</p>
            </div>

            <div className="rounded-xl border border-border-subtle bg-surface-muted p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-dark">
                  Regulator Incident Report Draft · Guidance Draft — Not Legal Certification
                </h3>
                <button
                  type="button"
                  onClick={() => copyText("Regulator Draft", incident.regulatorDraft)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border-subtle bg-surface-base px-2.5 font-mono text-xs text-text-secondary hover:text-brand-primary"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
              </div>
              <p className="mt-2 font-mono text-xs text-text-primary whitespace-pre-line break-words">
                {incident.regulatorDraft}
              </p>
            </div>
          </motion.section>
        </div>
      )}

      <footer className="border-t border-border-subtle pt-3 text-xs text-text-secondary break-words">
        {DISCLAIMERS.scopeLimitation}
      </footer>
    </main>
  );
}
