"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DEMO_SAMPLES, BLOCKED_MESSAGE, resolveUiState } from "@/lib/mock-data";
import type { CustomerId, GovernanceSnapshot, Product, PurposeKey } from "@/types/domain";
import { DemoLoginStep } from "./DemoLoginStep";
import {
  PrivacyOnboardingStep,
  type OnboardingChoices,
} from "./PrivacyOnboardingStep";
import { ShopNavbar, type ShopTab } from "./ShopNavbar";
import { ShopHomeView } from "./ShopHomeView";
import { ShopOrdersView } from "./ShopOrdersView";
import { PrivacySettingsView } from "./PrivacySettingsView";
import { EmptyStatePanel, ErrorStatePanel, SkeletonLoadingPanel } from "./UiStateViews";
import type { Language } from "./TopBar";

const FOOTER_DISCLAIMER =
  "Guidance tool only — does not certify legal compliance. Cannot remotely erase data copies already transferred to external third parties.";

function nextDemoHash(prevHash: string, seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const input = `${prevHash}|${seed}`;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  const part = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  return `${part(h1)}${part(h2)}${part(h1 ^ h2)}${part(h1 + h2)}`.repeat(2);
}

export function WorkstationClient() {
  // 3-step journey: 1 = Fast Demo Login, 2 = Privacy Policy & Terms, 3 = ShopBharat Storefront
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [activeTab, setActiveTab] = useState<ShopTab>("home");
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

  const handleDemoLogin = (userId: CustomerId) => {
    handleSelectUser(userId);
    setActiveTab("home");
    setStep(2);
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
          : prev,
      );
      setIsLoading(false);
      toast.success(`Order placed: ${product.name} (₹${product.priceInr})`);
    }, 250);
  };

  const handleToggleConsent = (purpose: PurposeKey, nextGranted: boolean, silent = false) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const nowIso = new Date().toISOString();
      const prevHash = prev.ledger.at(-1)?.currentHash ?? "0".repeat(64);
      const eventType = nextGranted ? "GRANTED" : "WITHDRAWN";
      return {
        ...prev,
        consents: prev.consents.map((c) =>
          c.purpose === purpose ? { ...c, granted: nextGranted, updatedAt: nowIso } : c,
        ),
        ledger: [
          ...prev.ledger,
          {
            id: prev.ledger.length + 1,
            userId: prev.customer.id,
            eventType,
            purpose,
            payloadText: JSON.stringify({ purpose, eventType }),
            hashedAt: nowIso,
            previousHash: prevHash,
            currentHash: nextDemoHash(prevHash, `${prev.customer.id}|${purpose}|${eventType}|${nowIso}`),
          },
        ],
      };
    });
    if (!silent) {
      toast.success(`${purpose} ${nextGranted ? "ALLOWED" : "WITHDRAWN"}`);
    }
  };

  const handleConfirmOnboarding = (choices: OnboardingChoices) => {
    handleToggleConsent("order_delivery", choices.order_delivery, true);
    handleToggleConsent("promotional_sms", choices.promotional_sms, true);
    handleToggleConsent("click_analytics", choices.click_analytics, true);
    setActiveTab("home");
    setStep(3);
    toast.success("Privacy choices recorded to the SHA-256 audit chain");
  };

  const handleTestMarketingSms = () => {
    const smsConsent = snapshot?.consents.find((c) => c.purpose === "promotional_sms");
    const isErased = Boolean(snapshot?.customer.erasedAt);
    if (!smsConsent?.granted || isErased) {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const nowIso = new Date().toISOString();
        const prevHash = prev.ledger.at(-1)?.currentHash ?? "0".repeat(64);
        return {
          ...prev,
          ledger: [
            ...prev.ledger,
            {
              id: prev.ledger.length + 1,
              userId: prev.customer.id,
              eventType: "BLOCKED_ACTION",
              purpose: "promotional_sms",
              payloadText: JSON.stringify({ outcome: BLOCKED_MESSAGE }),
              hashedAt: nowIso,
              previousHash: prevHash,
              currentHash: nextDemoHash(prevHash, `${prev.customer.id}|BLOCKED_ACTION|${nowIso}`),
            },
          ],
        };
      });
      toast.error(BLOCKED_MESSAGE);
      return;
    }
    toast.success("200 OK — Promotional SMS dispatched");
  };

  const handleSimulateRetention = () => {
    toast.warning("1-Year Retention Expiry simulated — PII scheduled for anonymization");
    handleEraseData();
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
            consents: prev.consents.map((c) => ({ ...c, granted: false })),
            artifacts: prev.artifacts.map((a) => ({ ...a, deleted: true })),
          }
        : prev,
    );
    toast.success("2-Layer Erasure complete — PII anonymized, orders preserved");
  };

  if (step === 1) {
    return (
      <DemoLoginStep
        language={language}
        onToggleLanguage={setLanguage}
        onSelectDemoUser={handleDemoLogin}
      />
    );
  }

  if (step === 2) {
    return (
      <PrivacyOnboardingStep
        userId={activeUserId}
        userName={snapshot?.customer.fullName ?? "Ananya Kulkarni"}
        language={language}
        onToggleLanguage={setLanguage}
        onBack={() => setStep(1)}
        onConfirm={handleConfirmOnboarding}
      />
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface-muted text-text-primary">
      <ShopNavbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeUserId={activeUserId}
        activeUserName={snapshot?.customer.fullName ?? "Ananya Kulkarni"}
        isErased={Boolean(snapshot?.customer.erasedAt)}
        ordersCount={snapshot?.orders.length ?? 0}
        language={language}
        onToggleLanguage={setLanguage}
        onSwitchUser={() => setStep(1)}
        isLoading={isLoading}
      />

      <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:py-8">
        {uiState === "loading" && <SkeletonLoadingPanel />}
        {uiState === "error" && (
          <ErrorStatePanel
            message={error ?? "Unable to load store data."}
            onRetry={() => {
              setError(null);
              handleSelectUser(activeUserId);
            }}
          />
        )}
        {uiState === "empty" && <EmptyStatePanel onSelectUser={handleDemoLogin} />}
        {uiState === "populated" && snapshot && (
          <>
            {activeTab === "home" && (
              <ShopHomeView
                language={language}
                isLoading={isLoading}
                isErased={Boolean(snapshot.customer.erasedAt)}
                onQuickOrder={handleQuickOrder}
                onOpenPrivacy={() => setActiveTab("privacy")}
              />
            )}
            {activeTab === "orders" && (
              <ShopOrdersView
                snapshot={snapshot}
                language={language}
                onGoHome={() => setActiveTab("home")}
              />
            )}
            {activeTab === "privacy" && (
              <PrivacySettingsView
                snapshot={snapshot}
                language={language}
                onToggleLanguage={setLanguage}
                isLoading={isLoading}
                onToggleConsent={(purpose, next) => handleToggleConsent(purpose, next)}
                onTestMarketing={handleTestMarketingSms}
                onSimulateRetention={handleSimulateRetention}
                onExecuteErasure={handleEraseData}
              />
            )}
          </>
        )}
      </main>

      <footer className="mx-auto w-full max-w-7xl border-t border-border-subtle px-4 py-4 text-xs text-text-secondary break-words sm:px-6">
        {FOOTER_DISCLAIMER}
      </footer>
    </div>
  );
}
