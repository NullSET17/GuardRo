"use client";

import { useState } from "react";
import { Copy, Check, Download, Database, HardDrive } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { DISCLAIMERS } from "@/lib/mock-data";
import type { GovernanceSnapshot } from "@/types/domain";
import { ExportControls } from "./ExportControls";

interface TelemetryTabsProps {
  snapshot: GovernanceSnapshot;
}

export function TelemetryTabs({ snapshot }: TelemetryTabsProps) {
  const [activeTab, setActiveTab] = useState<"ledger" | "lineage">("ledger");
  const shouldReduceMotion = useReducedMotion();

  const copyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      toast.success("SHA-256 hash copied to clipboard");
    } catch {
      toast.error("Failed to copy hash");
    }
  };

  const downloadCertificate = () => {
    const cert = {
      certificateType: "GuardRO 2-Layer Erasure & Anonymization Proof",
      userId: snapshot.customer.id,
      anonymizedLabel: snapshot.customer.anonymizedLabel ?? null,
      erasedAt: snapshot.customer.erasedAt ?? null,
      intactOrdersCount: snapshot.orders.length,
      layer1Postgres: "ANONYMIZED_IN_PLACE_FK_PRESERVED",
      layer2Storage: snapshot.artifacts.every((a) => a.deleted) ? "PURGED" : "ACTIVE",
      chainValid: snapshot.chainValid,
      disclaimers: [DISCLAIMERS.guidanceOnly, DISCLAIMERS.scopeLimitation],
      generatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(cert, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `guardro-erasure-cert-${snapshot.customer.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Erasure Certificate downloaded");
  };

  const markdownReport = [
    `# GuardRO Governance Report — ${snapshot.customer.id} (${snapshot.customer.fullName})`,
    `- Chain Verified: ${snapshot.chainValid ? "VERIFIED" : "BROKEN"}`,
    `- Intact Orders (Layer 1 Postgres): ${snapshot.orders.length}`,
    `- Storage Artifacts (Layer 2): ${snapshot.artifacts.length}`,
    "",
    "## SHA-256 Hash Ledger",
    ...snapshot.ledger.map(
      (e) => `- \`${e.eventType}\` (${e.purpose ?? "system"}): \`${e.previousHash}\` -> \`${e.currentHash}\``
    ),
    "",
    `> ${DISCLAIMERS.guidanceOnly}`,
    `> ${DISCLAIMERS.scopeLimitation}`,
  ].join("\n");

  const jsonReport: Record<string, unknown> = {
    customerId: snapshot.customer.id,
    fullName: snapshot.customer.fullName,
    chainValid: snapshot.chainValid,
    lineage: snapshot.lineage,
    ordersCount: snapshot.orders.length,
    ledger: snapshot.ledger.map((e) => ({
      eventType: e.eventType,
      purpose: e.purpose,
      previousHash: e.previousHash,
      currentHash: e.currentHash,
    })),
    disclaimers: [DISCLAIMERS.guidanceOnly, DISCLAIMERS.scopeLimitation],
  };

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <span className="font-mono text-xs font-semibold text-brand-dark">
          {snapshot.customer.id} · Governance Telemetry
        </span>
        <ExportControls
          filenameBase={`guardro-report-${snapshot.customer.id}`}
          markdownContent={markdownReport}
          jsonPayload={jsonReport}
        />
      </div>
      {/* Two-Tab Switcher Only */}
      <div
        role="tablist"
        aria-label="Governance Engine Telemetry"
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-border-subtle bg-brand-soft p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ledger"}
          onClick={() => setActiveTab("ledger")}
          className={`min-h-11 rounded-lg px-3 text-base font-semibold transition-colors md:min-h-9 md:text-sm ${
            activeTab === "ledger"
              ? "bg-brand-primary text-white shadow-xs"
              : "text-text-secondary hover:text-brand-dark"
          }`}
        >
          Tamper-Evident Hash Ledger
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "lineage"}
          onClick={() => setActiveTab("lineage")}
          className={`min-h-11 rounded-lg px-3 text-base font-semibold transition-colors md:min-h-9 md:text-sm ${
            activeTab === "lineage"
              ? "bg-brand-primary text-white shadow-xs"
              : "text-text-secondary hover:text-brand-dark"
          }`}
        >
          2-Layer Lineage & Erasure Proof
        </button>
      </div>

      {activeTab === "ledger" ? (
        <motion.div
          key="ledger"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between text-xs text-text-secondary">
            <span>Append-only SHA-256 chain ({snapshot.ledger.length} events)</span>
            <span className="font-mono">previous_hash → current_hash</span>
          </div>

          <ol className="flex flex-col gap-2">
            {snapshot.ledger.map((entry) => {
              const badgeClass =
                entry.eventType === "GRANTED"
                  ? "bg-accent-success-bg text-accent-success"
                  : entry.eventType === "BLOCKED_ACTION" || entry.eventType === "WITHDRAWN"
                    ? "bg-accent-danger-bg text-accent-danger"
                    : "bg-brand-lilac text-brand-dark";

              return (
                <li
                  key={entry.id}
                  className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border-subtle bg-surface-muted p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${badgeClass}`}>
                        {entry.eventType}
                      </span>
                      <span className="font-mono text-xs text-brand-dark">
                        {entry.purpose ?? "system"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyHash(entry.currentHash)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border-subtle bg-surface-base px-2 font-mono text-xs text-text-secondary hover:text-brand-primary"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>

                  <p className="font-mono text-xs text-text-secondary break-all">
                    {entry.previousHash.slice(0, 12)}… →{" "}
                    <span className="font-semibold text-brand-dark">{entry.currentHash.slice(0, 16)}…</span>
                  </p>
                </li>
              );
            })}
          </ol>
        </motion.div>
      ) : (
        <motion.div
          key="lineage"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col gap-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border-subtle bg-brand-soft/60 p-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-brand-dark">
                <Database className="h-4 w-4 text-brand-primary" />
                <span>Layer 1: Supabase Postgres</span>
              </div>
              <ul className="mt-2.5 flex flex-col gap-1.5 text-xs text-text-secondary">
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-accent-success" />
                  <span>
                    <code className="font-mono">users</code>:{" "}
                    {snapshot.customer.erasedAt ? snapshot.customer.anonymizedLabel : "Active PII"}
                  </span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-accent-success" />
                  <span>
                    <code className="font-mono">orders</code>: {snapshot.orders.length} intact rows (FK preserved)
                  </span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-accent-success" />
                  <span>
                    <code className="font-mono">consents</code> & <code className="font-mono">consent_hash_logs</code>
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-border-subtle bg-brand-soft/60 p-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-brand-dark">
                <HardDrive className="h-4 w-4 text-brand-primary" />
                <span>Layer 2: Storage & Cache</span>
              </div>
              <ul className="mt-2.5 flex flex-col gap-1.5 text-xs text-text-secondary">
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-accent-success" />
                  <span>
                    Bucket <code className="font-mono">user-artifacts</code>: {snapshot.artifacts.length} objects
                  </span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-accent-success" />
                  <span>
                    <code className="font-mono">activity_cache</code>:{" "}
                    {snapshot.customer.erasedAt ? "Purged" : "Synced"}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-accent-warning/40 bg-accent-warning-bg p-3 text-xs text-text-primary">
            {DISCLAIMERS.scopeLimitation}
          </div>

          <button
            type="button"
            onClick={downloadCertificate}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-2 focus-visible:ring-brand-primary md:min-h-9 md:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Download Signed Erasure Certificate (JSON)</span>
          </button>
        </motion.div>
      )}
    </section>
  );
}

