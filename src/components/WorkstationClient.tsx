"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DEMO_SAMPLES, DISCLAIMERS, BLOCKED_MESSAGE, resolveUiState } from "@/lib/mock-data";
import type { CustomerId, GovernanceSnapshot, Product, PurposeKey } from "@/types/domain";
import { TopBar, type Language } from "./TopBar";
import { StorefrontStrip } from "./StorefrontStrip";
import { ConsentCards } from "./ConsentCards";
import { ActionRightsBar } from "./ActionRightsBar";
import { TelemetryTabs } from "./TelemetryTabs";
import { EmptyStatePanel, ErrorStatePanel, SkeletonLoadingPanel } from "./UiStateViews";

export function WorkstationClient() {
  const [activeUserId, setActiveUserId] = useState<CustomerId>("user_402");
  const [language, setLanguage] = useState<Language>("en");
  const [snapshot, setSnapshot] = useState<GovernanceSnapshot | null>(DEMO_SAMPLES[0].snapshot);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uiState = resolveUiState({ isLoading, error, hasData: snapshot !== null });

  const handleSelectUser = (userId: CustomerId) => {
    const found = DEMO_SAMPLES.find((s) => s.id === userId);
    if (!found) return;
    setActiveUserId(userId);
    setSnapshot(found.snapshot);
    toast.info(`Switched to ${found.snapshot.customer.fullName} (${userId})`);
  };

  const handleQuickOrder = (product: Product) => {
    setIsLoading(true);
    setTimeout(() => {
      setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            orders: [
              {
                id: prev.orders.length + 1,
                orderNumber: `SB-${Math.floor(10000 + Math.random() * 90000)}`,
                userId: prev.customer.id,
                productSku: product.sku,
                productName: product.name,
                amountInr: product.priceInr,
                createdAt: new Date().toISOString(),
              },
              ...prev.orders,
            ],
          }
        : prev
    );
      setIsLoading(false);
      toast.success(`Order placed: ${product.name} (₹${product.priceInr})`);
    }, 250);
  };

  const handleToggleConsent = (purpose: PurposeKey, nextGranted: boolean) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            consents: prev.consents.map((c) =>
              c.purpose === purpose ? { ...c, granted: nextGranted, updatedAt: new Date().toISOString() } : c
            ),
          }
        : prev
    );
    toast.success(`${purpose} ${nextGranted ? "GRANTED" : "WITHDRAWN"}`);
  };

  const handleTestMarketingSms = () => {
    const smsConsent = snapshot?.consents.find((c) => c.purpose === "promotional_sms");
    if (!smsConsent?.granted) {
      toast.error(BLOCKED_MESSAGE);
      return;
    }
    toast.success("200 OK — Promotional SMS dispatched");
  };

  const handleSimulateRetention = () => {
    toast.warning("1-Year Retention Expiry simulated — PII scheduled for anonymization");
  };

  const handleEraseData = () => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            customer: {
              ...prev.customer,
              erasedAt: new Date().toISOString(),
              anonymizedLabel: `ANONYMIZED_${prev.customer.id.replace("user_", "")}`,
            },
            artifacts: prev.artifacts.map((a) => ({ ...a, deleted: true })),
          }
        : prev
    );
    toast.success("2-Layer Erasure complete — PII anonymized, orders preserved");
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-7xl min-w-0 flex-col gap-5 px-4 py-4 sm:px-6 md:py-6">
      <TopBar
        activeUserId={activeUserId}
        onSelectUser={handleSelectUser}
        language={language}
        onToggleLanguage={setLanguage}
        chainValid={snapshot?.chainValid ?? true}
        isLoading={isLoading}
        isDemoFallback
      />

      {uiState === "loading" && <SkeletonLoadingPanel />}
      {uiState === "error" && (
        <ErrorStatePanel
          message={error ?? "Unable to load governance telemetry."}
          onRetry={() => {
            setError(null);
            handleSelectUser(activeUserId);
          }}
        />
      )}
      {uiState === "empty" && <EmptyStatePanel onSelectUser={handleSelectUser} />}
      {uiState === "populated" && snapshot && (
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:gap-6">
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            <StorefrontStrip
              language={language}
              ordersCount={snapshot.orders.length}
              isLoading={isLoading}
              onQuickOrder={handleQuickOrder}
            />
            <ConsentCards
              language={language}
              consents={snapshot.consents}
              isLoading={isLoading}
              onToggleConsent={handleToggleConsent}
            />
            <ActionRightsBar
              isLoading={isLoading}
              isErased={Boolean(snapshot.customer.erasedAt)}
              onTestMarketingSms={handleTestMarketingSms}
              onSimulateRetention={handleSimulateRetention}
              onEraseData={handleEraseData}
            />
          </div>

          <div className="min-w-0 lg:col-span-7">
            <TelemetryTabs snapshot={snapshot} />
          </div>
        </div>
      )}

      <footer className="border-t border-border-subtle pt-3 text-xs text-text-secondary break-words">
        {DISCLAIMERS.scopeLimitation}
      </footer>
    </main>
  );
}
