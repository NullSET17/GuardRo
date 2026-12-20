"use client";

import { CheckCircle2, Database, Package, ShieldCheck } from "lucide-react";
import type { GovernanceSnapshot } from "@/types/domain";
import type { Language } from "./TopBar";

interface ShopOrdersViewProps {
  snapshot: GovernanceSnapshot;
  language: Language;
  onGoHome: () => void;
}

export function ShopOrdersView({ snapshot, language, onGoHome }: ShopOrdersViewProps) {
  const orders = snapshot.orders ?? [];
  const isErased = Boolean(snapshot.customer.erasedAt);
  const anonymizedId =
    snapshot.customer.anonymizedLabel ?? `ANONYMIZED_${snapshot.customer.id.replace("user_", "")}`;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-base p-5 shadow-[0_4px_24px_rgba(47,28,106,0.05)] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-brand-dark">
            {language === "hi"
              ? "आपके ऑर्डर"
              : language === "kn"
                ? "ನಿಮ್ಮ ಆರ್ಡರ್‌ಗಳು"
                : "Order History"}
          </h1>
          <p className="mt-1 text-sm text-text-secondary break-words">
            {isErased
              ? `Account anonymized as ${anonymizedId}. All ${orders.length} non-personal order records remain intact.`
              : `Showing ${orders.length} placed order(s) for ${snapshot.customer.fullName} (${snapshot.customer.id}).`}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-brand-primary/30 bg-brand-soft px-4 text-sm font-semibold text-brand-primary transition-colors hover:bg-brand-lilac focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:outline-none md:min-h-9"
        >
          <Package className="h-4 w-4 shrink-0" />
          <span>{language === "hi" ? "और खरीदारी करें" : "Continue Shopping"}</span>
        </button>
      </section>

      {/* Foreign-Key Preservation Proof Banner */}
      <div
        className={`flex flex-col gap-2 rounded-2xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
          isErased
            ? "border-accent-success/40 bg-accent-success-bg text-text-primary"
            : "border-border-subtle bg-brand-soft text-text-primary"
        }`}
      >
        <div className="flex items-start gap-2.5 sm:items-center">
          {isErased ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-success sm:mt-0" />
          ) : (
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary sm:mt-0" />
          )}
          <span className="font-medium break-words">
            {isErased
              ? `Personal data erased (${anonymizedId}), order ledger preserved via foreign-key ON DELETE RESTRICT with zero broken links.`
              : "Non-personal order records are stored separately from contact PII and stay intact even if you erase your personal data."}
          </span>
        </div>
        <span className="shrink-0 font-mono text-xs font-bold text-brand-dark">
          {orders.length} INTACT
        </span>
      </div>

      {/* Desktop Table */}
      <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-base shadow-[0_4px_24px_rgba(47,28,106,0.05)]">
        {orders.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-text-secondary">
              {language === "hi" ? "अभी कोई ऑर्डर नहीं है।" : "No orders placed yet."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border-subtle bg-surface-muted text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  <tr>
                    <th className="px-5 py-3">Order Code</th>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Account Ref</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {orders.map((order) => (
                    <tr key={`${order.id}-${order.orderNumber}`} className="hover:bg-brand-soft/40">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-brand-dark">
                        #{order.orderNumber.replace(/^#/, "")}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-text-primary">
                        {order.productName}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-text-secondary">
                        {isErased ? anonymizedId : order.userId}
                      </td>
                      <td className="px-5 py-3.5 font-mono font-semibold text-brand-dark">
                        ₹{order.amountInr.toLocaleString("en-IN")}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-text-secondary">
                        {new Date(order.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent-success-bg px-2.5 py-0.5 font-mono text-xs font-semibold text-accent-success">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{isErased ? "RETAINED" : "CONFIRMED"}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="flex flex-col divide-y divide-border-subtle md:hidden">
              {orders.map((order) => (
                <div
                  key={`${order.id}-${order.orderNumber}`}
                  className="flex flex-col gap-2 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-brand-dark">
                      #{order.orderNumber.replace(/^#/, "")}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent-success-bg px-2.5 py-0.5 font-mono text-xs font-semibold text-accent-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isErased ? "RETAINED" : "CONFIRMED"}</span>
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-text-primary break-words">
                    {order.productName}
                  </p>
                  <div className="flex items-center justify-between gap-2 font-mono text-xs text-text-secondary">
                    <span>{isErased ? anonymizedId : order.userId}</span>
                    <span className="text-sm font-bold text-brand-dark">
                      ₹{order.amountInr.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

