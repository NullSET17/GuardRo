"use client";

import {
  Activity,
  CheckCircle2,
  Database,
  HardDrive,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { GovernanceSnapshot } from "@/types/domain";

export type ActivityOutcome = "SENT" | "BLOCKED" | "ERASED" | "UPDATED" | "SHARED";

export interface ActivityEvent {
  id: string;
  outcome: ActivityOutcome;
  title: string;
  condition: string;
  whatWentOut: string;
  fields?: string[];
  recipient?: string;
  timestamp: string;
}

interface PrivacyStatusPanelProps {
  snapshot: GovernanceSnapshot;
  activityLog: ActivityEvent[];
}

const OUTCOME_STYLE: Record<ActivityOutcome, { badge: string; dot: string }> = {
  SENT: {
    badge: "bg-accent-success-bg text-accent-success border-accent-success/25",
    dot: "bg-accent-success",
  },
  UPDATED: {
    badge: "bg-brand-soft text-brand-primary border-brand-primary/25",
    dot: "bg-brand-primary",
  },
  BLOCKED: {
    badge: "bg-accent-danger-bg text-accent-danger border-accent-danger/25",
    dot: "bg-accent-danger",
  },
  ERASED: {
    badge: "bg-[#f3ecff] text-[#3b1d8c] border-[#673de6]/25",
    dot: "bg-[#673de6]",
  },
  SHARED: {
    badge: "bg-accent-warning-bg text-[#92400e] border-accent-warning/35",
    dot: "bg-accent-warning",
  },
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function PrivacyStatusPanel({ snapshot, activityLog }: PrivacyStatusPanelProps) {
  const isErased = Boolean(snapshot.customer.erasedAt);
  const anonymizedId =
    snapshot.customer.anonymizedLabel ?? `ANONYMIZED_${snapshot.customer.id.replace("user_", "")}`;
  const allowedCount = snapshot.consents.filter((c) => c.granted).length;
  const totalConsents = snapshot.consents.length;
  const activeArtifacts = (snapshot.artifacts ?? []).filter((a) => !a.deleted).length;
  const totalArtifacts = (snapshot.artifacts ?? []).length;
  const ordersCount = snapshot.orders?.length ?? 0;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-base p-5 shadow-[0_4px_24px_rgba(47,28,106,0.05)]">
      {/* Top Row: Overall Live Condition */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-brand-primary" />
          <h2 className="text-base font-bold text-brand-dark">Live Data & Delivery Status</h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold ${
            isErased
              ? "border-[#673de6]/30 bg-[#f3ecff] text-[#3b1d8c]"
              : "border-accent-success/30 bg-accent-success-bg text-accent-success"
          }`}
        >
          {isErased ? (
            <>
              <Lock className="h-3.5 w-3.5" />
              <span>ERASED · {anonymizedId}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>ACTIVE PROFILE</span>
            </>
          )}
        </span>
      </div>

      {/* 4 Clean Condition Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Personal Data Condition */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-text-secondary">Personal Data (PII)</span>
            {isErased ? (
              <span className="rounded-full bg-[#f3ecff] px-2 py-0.5 font-mono text-[10px] font-bold text-[#3b1d8c]">
                WIPED
              </span>
            ) : (
              <span className="rounded-full bg-accent-success-bg px-2 py-0.5 font-mono text-[10px] font-bold text-accent-success">
                ACTIVE
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-bold text-brand-dark break-words">
            {isErased ? anonymizedId : snapshot.customer.fullName}
          </p>
          <p className="mt-0.5 text-xs text-text-secondary break-words">
            {isErased
              ? "Name, email, phone & address removed"
              : snapshot.customer.maskedEmail ?? snapshot.customer.id}
          </p>
        </div>

        {/* Card 2: Layer 1 Postgres */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
              <Database className="h-3.5 w-3.5 text-brand-primary" />
              <span>Layer 1 · Database</span>
            </span>
            <span className="rounded-full bg-accent-success-bg px-2 py-0.5 font-mono text-[10px] font-bold text-accent-success">
              {isErased ? "ANONYMIZED" : "SYNCED"}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-bold text-brand-dark">
            {ordersCount} {ordersCount === 1 ? "Order" : "Orders"} Kept Intact
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            {isErased ? "PII cleared, order links unbroken" : "Active rows in Supabase Postgres"}
          </p>
        </div>

        {/* Card 3: Layer 2 Storage & Cache */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
              <HardDrive className="h-3.5 w-3.5 text-brand-primary" />
              <span>Layer 2 · Storage</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                isErased || activeArtifacts === 0
                  ? "bg-[#f3ecff] text-[#3b1d8c]"
                  : "bg-brand-soft text-brand-primary"
              }`}
            >
              {isErased || activeArtifacts === 0 ? "PURGED" : "STORED"}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-bold text-brand-dark">
            {isErased ? "0 Active Files" : `${activeArtifacts} of ${totalArtifacts} Files`}
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            {isErased ? "Storage bucket & cache cleared" : "Session artifacts & activity cache"}
          </p>
        </div>

        {/* Card 4: Permissions & Hash Chain */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
              {snapshot.chainValid ? (
                <ShieldCheck className="h-3.5 w-3.5 text-accent-success" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 text-accent-danger" />
              )}
              <span>Permissions</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                snapshot.chainValid
                  ? "bg-accent-success-bg text-accent-success"
                  : "bg-accent-danger-bg text-accent-danger"
              }`}
            >
              {snapshot.chainValid ? "VERIFIED" : "ALERT"}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-bold text-brand-dark">
            {allowedCount} of {totalConsents} Allowed
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            {snapshot.ledger.length} tamper-evident audit entries
          </p>
        </div>
      </div>

      {/* Live "What Happened" Feed */}
      <div className="border-t border-border-subtle pt-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
            Recent Activity — What Happened & What Went Out
          </h3>
          <span className="font-mono text-[11px] text-text-secondary">
            {activityLog.length} {activityLog.length === 1 ? "event" : "events"}
          </span>
        </div>

        {activityLog.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-subtle bg-surface-muted/40 px-4 py-3 text-xs text-text-secondary">
            No actions triggered yet. Toggle a permission, click <strong>Test Promotional SMS</strong>,{" "}
            <strong>Third-Party Data Share Demo</strong>, or <strong>Erase My Data</strong> below to see the
            exact condition and delivery outcome here.
          </div>
        ) : (
          <ol className="flex flex-col gap-2">
            {activityLog.slice(0, 6).map((item) => {
              const style = OUTCOME_STYLE[item.outcome];
              return (
                <li
                  key={item.id}
                  className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border-subtle bg-surface-muted/50 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${style.badge}`}
                      >
                        {item.outcome === "BLOCKED" ? (
                          <XCircle className="h-3 w-3 shrink-0" />
                        ) : item.outcome === "SENT" ? (
                          <Mail className="h-3 w-3 shrink-0" />
                        ) : (
                          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                        )}
                        {item.outcome}
                      </span>
                      <span className="text-sm font-bold text-brand-dark break-words">
                        {item.title}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-text-secondary">
                      {formatTime(item.timestamp)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                    <p className="text-text-secondary break-words">
                      <span className="font-semibold text-brand-dark">Condition:</span>{" "}
                      {item.condition}
                    </p>
                    <p className="text-text-secondary break-words">
                      <span className="font-semibold text-brand-dark">Result:</span>{" "}
                      {item.whatWentOut}
                    </p>
                  </div>

                  {(item.fields?.length || item.recipient) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {item.fields?.map((field) => (
                        <span
                          key={field}
                          className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-brand-dark ring-1 ring-border-subtle"
                        >
                          {field}
                        </span>
                      ))}
                      {item.recipient && (
                        <span className="font-mono text-[11px] text-text-secondary break-all">
                          To: {item.recipient}
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
