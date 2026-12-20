"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  executeErasure as apiExecuteErasure,
  simulateRetention as apiSimulateRetention,
  testMarketingAction,
  toggleConsent as apiToggleConsent,
} from "@/lib/api-client";
import { DEMO_SAMPLES, BLOCKED_MESSAGE, resolveUiState } from "@/lib/mock-data";
import type { PurposeCode } from "@/types/api";
import type { CustomerId, GovernanceSnapshot, Product, PurposeKey } from "@/types/domain";
import { DemoLoginStep, type DemoLoginProfile } from "./DemoLoginStep";
import {
  PrivacyOnboardingStep,
  type OnboardingChoices,
} from "./PrivacyOnboardingStep";
import { ShopNavbar, type ShopTab } from "./ShopNavbar";
import { ShopHomeView } from "./ShopHomeView";
import { ShopOrdersView } from "./ShopOrdersView";
import { PrivacySettingsView, type ThirdPartyShareReceipt } from "./PrivacySettingsView";
import { EmptyStatePanel, ErrorStatePanel, SkeletonLoadingPanel } from "./UiStateViews";
import type { Language } from "./TopBar";

const FOOTER_DISCLAIMER =
  "Guidance tool only — does not certify legal compliance. Cannot remotely erase data copies already transferred to external third parties.";

const PROFILE_STORAGE_KEY = "nammacart_customer_profile";

const PURPOSE_TO_API_CODE: Record<PurposeKey, PurposeCode> = {
  promotional_sms: "marketing_sms",
  order_delivery: "order_fulfillment",
  click_analytics: "behavioral_analytics",
};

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
  // 3-step journey: 1 = Fast Demo Login, 2 = Privacy Policy & Terms, 3 = NammaCart Storefront
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [activeTab, setActiveTab] = useState<ShopTab>("home");
  const [activeUserId, setActiveUserId] = useState<CustomerId>("user_402");
  const [apiUserId, setApiUserId] = useState<string>("user_402");
  const [customerName, setCustomerName] = useState("Ananya Kulkarni");
  const [customerPhone, setCustomerPhone] = useState("+91 99999 12402");
  const [customerEmail, setCustomerEmail] = useState("vinayss8147@gmail.com");
  const [language, setLanguage] = useState<Language>("en");
  const [snapshot, setSnapshot] = useState<GovernanceSnapshot | null>(DEMO_SAMPLES[0].snapshot);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastThirdPartyShare, setLastThirdPartyShare] = useState<ThirdPartyShareReceipt | null>(
    null,
  );
  // Serializes background Supabase syncs (upsert / consent toggle / erasure) so marketing or
  // third-party actions never race ahead of a recent Allow/Withdraw/Erase click.
  const pendingSyncRef = useRef<Promise<unknown>>(Promise.resolve());

  const enqueueSync = (task: () => Promise<unknown>) => {
    const next = pendingSyncRef.current.then(task, task).catch(() => undefined);
    pendingSyncRef.current = next;
    return next;
  };

  const uiState = resolveUiState({ isLoading, error, hasData: snapshot !== null });

  const handleSelectUser = (
    userId: CustomerId,
    overrides?: Partial<DemoLoginProfile> & { resolvedApiUserId?: string },
  ) => {
    const found = DEMO_SAMPLES.find((s) => s.id === userId);
    if (!found) return;
    const nextApiId = overrides?.resolvedApiUserId ?? userId;
    const nextName = overrides?.customerName ?? found.snapshot.customer.fullName;
    const nextPhone = overrides?.customerPhone ?? found.snapshot.customer.maskedPhone ?? "+91 99999 12402";
    const nextEmail = overrides?.customerEmail ?? found.snapshot.customer.maskedEmail ?? "vinayss8147@gmail.com";

    setActiveUserId(userId);
    setApiUserId(nextApiId);
    setCustomerName(nextName);
    setCustomerPhone(nextPhone);
    setCustomerEmail(nextEmail);
    setSnapshot({
      ...found.snapshot,
      customer: {
        ...found.snapshot.customer,
        fullName: nextName,
        displayName: nextName,
        maskedEmail: nextEmail,
      },
    });

    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(
          PROFILE_STORAGE_KEY,
          JSON.stringify({
            userId: nextApiId,
            customerName: nextName,
            customerPhone: nextPhone,
            customerEmail: nextEmail,
          }),
        );
      } catch {
        // Ignore storage quota errors in private browsing.
      }
    }
    toast.info(`Switched to ${nextName} (${nextApiId})`);
  };

  const upsertUserProfile = async (profile: DemoLoginProfile): Promise<string> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2_500);
    try {
      const res = await fetch("/api/users/upsert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(profile.isCustomUser ? {} : { userId: profile.userId }),
          fullName: profile.customerName,
          phone: profile.customerPhone,
          email: profile.customerEmail,
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        const json = (await res.json()) as { success?: boolean; data?: { user?: { id?: string } } };
        if (json.success && json.data?.user?.id) {
          return json.data.user.id;
        }
      }
    } catch {
      // Stage Demo Fallback: continue cleanly without blocking navigation.
    } finally {
      clearTimeout(timer);
    }
    return profile.userId;
  };

  const handleSyncPreset = (profile: DemoLoginProfile) => {
    void upsertUserProfile(profile);
  };

  const handleDemoLogin = (profile: DemoLoginProfile) => {
    // Advance immediately so login never hangs on slow Supabase/network calls;
    // persist to /api/users/upsert in the background and update apiUserId if a new ID is returned.
    handleSelectUser(profile.userId, { ...profile, resolvedApiUserId: profile.userId });
    setActiveTab("home");
    setStep(2);

    enqueueSync(async () => {
      const resolvedId = await upsertUserProfile(profile);
      if (resolvedId && resolvedId !== profile.userId) {
        setApiUserId(resolvedId);
        if (typeof window !== "undefined") {
          try {
            window.sessionStorage.setItem(
              PROFILE_STORAGE_KEY,
              JSON.stringify({
                userId: resolvedId,
                customerName: profile.customerName,
                customerPhone: profile.customerPhone,
                customerEmail: profile.customerEmail,
              }),
            );
          } catch {
            // Ignore storage quota errors.
          }
        }
      }
    });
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

    enqueueSync(() =>
      apiToggleConsent({
        userId: apiUserId,
        purposeCode: PURPOSE_TO_API_CODE[purpose],
        granted: nextGranted,
      }),
    );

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

  const appendBlockedLedgerEntry = () => {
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
  };

  const handleTestMarketingSms = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      // Wait for any in-flight Allow/Withdraw/Erase sync so Supabase reflects the latest state.
      await pendingSyncRef.current;

      const response = await testMarketingAction({
        userId: apiUserId,
        customerName,
        customerPhone,
        recipientEmail: snapshot?.customer.erasedAt ? "" : customerEmail,
      });

      if (!response.success) {
        appendBlockedLedgerEntry();
        toast.error(response.error || BLOCKED_MESSAGE);
        return;
      }

      const channel = response.data.channel ?? "simulated_sms";
      if (response.data.emailSent && response.data.telegramSent) {
        toast.success(`200 OK — Sent via Gmail (${response.data.recipientEmail}) & Telegram`);
      } else if (response.data.emailSent) {
        toast.success(`200 OK — Sent via Gmail to ${response.data.recipientEmail}`);
      } else if (response.data.telegramSent) {
        toast.success("200 OK — Sent via Telegram Bot API");
      } else {
        toast.success(`200 OK — Promotional offer dispatched (${channel})`);
      }
    } catch {
      const smsConsent = snapshot?.consents.find((c) => c.purpose === "promotional_sms");
      const isErased = Boolean(snapshot?.customer.erasedAt);
      if (!smsConsent?.granted || isErased) {
        appendBlockedLedgerEntry();
        toast.error(BLOCKED_MESSAGE);
      } else {
        toast.success("200 OK — Promotional offer dispatched (demo fallback)");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSimulateRetention = () => {
    toast.warning("1-Year Retention Expiry simulated — PII scheduled for anonymization");
    enqueueSync(() => apiSimulateRetention({ userId: apiUserId }));
    handleEraseData(true);
  };

  const handleEraseData = (skipApiCall = false) => {
    if (!skipApiCall) {
      enqueueSync(() => apiExecuteErasure({ userId: apiUserId, triggerReason: "USER_REQUEST" }));
    }
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(PROFILE_STORAGE_KEY);
      } catch {
        // Ignore storage errors.
      }
    }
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

  const handleSimulateThirdPartyShare = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      await pendingSyncRef.current;
      if (snapshot?.customer.erasedAt) {
        appendBlockedLedgerEntry();
        toast.error("Blocked by GuardRO: Customer personal data has already been erased.");
        return;
      }

      const res = await fetch("/api/actions/third-party-share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: apiUserId,
          customerName,
          customerEmail,
          customerPhone,
        }),
      });
      const json = (await res.json()) as { success?: boolean; data?: ThirdPartyShareReceipt; error?: string };
      if (res.ok && json.success && json.data) {
        setLastThirdPartyShare(json.data);
        toast.warning(
          `Third-party share (${json.data.transferId}): sent to ${json.data.thirdPartyEmail} & notified ${json.data.userNotifiedEmail} of exposed fields (${json.data.sharedFields.join(", ")})`,
        );
      } else {
        toast.error(json.error ?? "Third-party share simulation failed.");
      }
    } catch {
      toast.error("Unable to reach third-party share endpoint.");
    } finally {
      setIsLoading(false);
    }
  };

  if (step === 1) {
    return (
      <DemoLoginStep
        language={language}
        isLoading={isLoading}
        onToggleLanguage={setLanguage}
        onSyncPreset={handleSyncPreset}
        onContinue={handleDemoLogin}
      />
    );
  }

  if (step === 2) {
    return (
      <PrivacyOnboardingStep
        userId={apiUserId}
        userName={customerName}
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
        activeUserId={apiUserId}
        activeUserName={customerName}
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
        {uiState === "empty" && (
          <EmptyStatePanel
            onSelectUser={(userId) => {
              handleSelectUser(userId);
              setStep(2);
            }}
          />
        )}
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
                onTestMarketing={() => void handleTestMarketingSms()}
                onSimulateRetention={handleSimulateRetention}
                onExecuteErasure={() => handleEraseData()}
                onSimulateThirdPartyShare={() => void handleSimulateThirdPartyShare()}
                lastThirdPartyShare={lastThirdPartyShare}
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

