"use client";

import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Languages,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { CONSENT_PURPOSES, DISCLAIMERS, KANNADA_CONSENT_COPY } from "@/lib/mock-data";
import {
  stopVoicePlayback,
  subscribeVoicePlayback,
  toggleVoicePlayback,
} from "@/lib/voice-reader";
import type { GovernanceSnapshot, PurposeKey } from "@/types/domain";
import { PrivacyStatusPanel, type ActivityEvent } from "./PrivacyStatusPanel";
import { TelemetryTabs } from "./TelemetryTabs";
import type { Language } from "./TopBar";

export interface ThirdPartyShareReceipt {
  transferId: string;
  partnerName: string;
  thirdPartyEmail: string;
  userNotifiedEmail: string;
  sharedFields: string[];
  partnerEmailSent: boolean;
  userEmailSent: boolean;
  timestamp: string;
}

interface PrivacySettingsViewProps {
  snapshot: GovernanceSnapshot;
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  isLoading: boolean;
  onToggleConsent: (purpose: PurposeKey, nextGranted: boolean) => void;
  onTestMarketing: () => void;
  onSimulateRetention: () => void;
  onExecuteErasure: () => void;
  onSimulateThirdPartyShare: () => void;
  lastThirdPartyShare: ThirdPartyShareReceipt | null;
  activityLog: ActivityEvent[];
}

const DISPLAY_TITLES: Record<PurposeKey, Record<Language, string>> = {
  promotional_sms: {
    en: "Promotional SMS",
    hi: "प्रचार एसएमएस",
    kn: KANNADA_CONSENT_COPY.promotional_sms.title,
  },
  order_delivery: {
    en: "Order Delivery & Invoices",
    hi: "ऑर्डर डिलीवरी और चालान",
    kn: KANNADA_CONSENT_COPY.order_delivery.title,
  },
  click_analytics: {
    en: "Browsing Analytics",
    hi: "ब्राउज़िंग एनालिटिक्स",
    kn: KANNADA_CONSENT_COPY.click_analytics.title,
  },
};

export function PrivacySettingsView({
  snapshot,
  language,
  onToggleLanguage,
  isLoading,
  onToggleConsent,
  onTestMarketing,
  onSimulateRetention,
  onExecuteErasure,
  onSimulateThirdPartyShare,
  lastThirdPartyShare,
  activityLog,
}: PrivacySettingsViewProps) {
  const [auditOpen, setAuditOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const isErased = Boolean(snapshot.customer.erasedAt);
  const anonymizedId =
    snapshot.customer.anonymizedLabel ?? `ANONYMIZED_${snapshot.customer.id.replace("user_", "")}`;

  useEffect(() => {
    setIsMac(typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform));
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeVoicePlayback(setPlayingId);
    return () => {
      unsubscribe();
      stopVoicePlayback();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isLoading) {
        e.preventDefault();
        onTestMarketing();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLoading, onTestMarketing]);

  const handleLanguageChange = (nextLang: Language) => {
    stopVoicePlayback();
    onToggleLanguage(nextLang);
  };

  const getDescription = (purposeKey: PurposeKey, plainLanguage: { en: string; hi: string }) => {
    if (language === "kn") return KANNADA_CONSENT_COPY[purposeKey].plainLanguage;
    return plainLanguage[language];
  };

  const downloadCertificate = () => {
    const cert = {
      certificateId: `GRO-CERT-${snapshot.customer.id.replace("user_", "")}-${Math.floor(Date.now() / 1000)}`,
      userId: snapshot.customer.id,
      anonymizedAs: isErased ? anonymizedId : null,
      erasedAt: snapshot.customer.erasedAt ?? null,
      retainedOrdersCount: snapshot.orders?.length ?? 0,
      layer1Postgres: isErased ? "ANONYMIZED_IN_PLACE_FK_PRESERVED" : "ACTIVE",
      layer2Storage: (snapshot.artifacts ?? []).every((a) => a.deleted) ? "PURGED" : "ACTIVE",
      chainValid: snapshot.chainValid,
      scopeLimitationNotice: DISCLAIMERS.scopeLimitation,
      guidanceNotice: DISCLAIMERS.guidanceOnly,
      generatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(cert, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `erasure-certificate-${snapshot.customer.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Erasure Certificate downloaded");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-base p-5 shadow-[0_4px_24px_rgba(47,28,106,0.05)] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-brand-dark">
            {language === "hi"
              ? "गोपनीयता और सहमति सेटिंग्स"
              : language === "kn"
                ? "ಗೌಪ್ಯತೆ ಮತ್ತು ಸಮ್ಮತಿ ಸೆಟ್ಟಿಂಗ್‌ಗಳು"
                : "Privacy Settings"}
          </h1>
          <p className="mt-1 text-sm text-text-secondary break-words">
            {isErased
              ? `Personal data anonymized as ${anonymizedId}. All ${snapshot.orders?.length ?? 0} order(s) remain intact.`
              : `Control each data permission individually for ${snapshot.customer.fullName} (${snapshot.customer.id}).`}
          </p>
        </div>

        <div
          role="group"
          aria-label="Language"
          className="inline-flex shrink-0 rounded-xl border border-border-subtle bg-brand-soft p-1"
        >
          {(
            [
              ["en", "English"],
              ["hi", "हिन्दी"],
              ["kn", "ಕನ್ನಡ"],
            ] as const
          ).map(([lang, label]) => (
            <button
              key={lang}
              type="button"
              onClick={() => handleLanguageChange(lang)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors md:min-h-9 ${
                language === lang
                  ? "bg-brand-primary text-white"
                  : "text-text-secondary hover:text-brand-dark"
              }`}
            >
              {lang === "en" && <Languages className="h-4 w-4 shrink-0" />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Live Status Summary & Activity Feed */}
      <PrivacyStatusPanel snapshot={snapshot} activityLog={activityLog} />

      {/* Section 1: Point-by-Point Purpose Cards + Test Promotional SMS */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-base p-5 shadow-[0_4px_24px_rgba(47,28,106,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-brand-dark">
            {language === "hi"
              ? "डेटा अनुमतियाँ (बिंदु-वार)"
              : language === "kn"
                ? "ಬಿಂದು-ವಾರು ಡೇಟಾ ಅನುಮತಿಗಳು"
                : "Point-by-Point Data Permissions"}
          </h2>
          <span className="font-mono text-xs text-text-secondary">No bundled consent</span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {CONSENT_PURPOSES.map((purpose) => {
            const record = snapshot.consents.find((c) => c.purpose === purpose.key);
            const granted = record?.granted ?? false;
            const title = DISPLAY_TITLES[purpose.key][language];
            const desc = getDescription(purpose.key, purpose.plainLanguage);
            const trackId = `privacy-card-${purpose.key}`;
            const isPlaying = playingId === trackId;

            return (
              <div
                key={purpose.key}
                className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-border-subtle p-4 transition-colors hover:border-brand-primary/40"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-brand-dark break-words">{title}</h3>
                    <button
                      type="button"
                      aria-pressed={isPlaying}
                      aria-label={isPlaying ? `Stop voice for ${title}` : `Listen to ${title}`}
                      onClick={() =>
                        toggleVoicePlayback({
                          id: trackId,
                          language,
                          fallbackText: `${title}. ${desc}`,
                        })
                      }
                      className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors md:min-h-9 ${
                        isPlaying
                          ? "border-accent-danger/40 bg-accent-danger-bg text-accent-danger hover:bg-accent-danger/15"
                          : "border-border-subtle bg-brand-soft text-brand-primary hover:bg-brand-lilac"
                      }`}
                    >
                      {isPlaying ? (
                        <Square className="h-3.5 w-3.5 shrink-0 fill-current" />
                      ) : (
                        <Volume2 className="h-4 w-4 shrink-0" />
                      )}
                      <span>{isPlaying ? "Stop" : "Listen"}</span>
                    </button>
                  </div>
                  <p className="font-mono text-[11px] text-text-secondary">
                    {purpose.fields.join(", ")}
                  </p>
                  <p className="text-sm leading-relaxed text-text-secondary break-words">{desc}</p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                      granted
                        ? "bg-accent-success-bg text-accent-success"
                        : "bg-accent-danger-bg text-accent-danger"
                    }`}
                  >
                    {granted ? "ALLOWED" : "WITHDRAWN"}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={granted}
                    disabled={isLoading || isErased}
                    onClick={() => onToggleConsent(purpose.key, !granted)}
                    className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold transition-colors disabled:opacity-50 md:min-h-9 ${
                      granted
                        ? "border border-accent-danger/30 bg-accent-danger-bg text-accent-danger hover:bg-accent-danger/15"
                        : "bg-brand-primary text-white hover:bg-brand-primary-hover"
                    }`}
                  >
                    {granted ? "Withdraw" : "Allow"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-secondary">
            Verify live middleware enforcement: returns HTTP 403 when Promotional SMS is withdrawn.
          </p>
          <button
            type="button"
            disabled={isLoading}
            onClick={onTestMarketing}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-primary-hover disabled:opacity-50 md:min-h-9"
          >
            <Send className="h-4 w-4 shrink-0" />
            <span>Test Promotional SMS</span>
            <kbd className="hidden rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px] sm:inline-block">
              {isMac ? "⌘" : "Ctrl"}+Enter
            </kbd>
          </button>
        </div>
      </section>

      {/* Section 2: Data Erasure & 1-Year Retention Controls */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-base p-5 shadow-[0_4px_24px_rgba(47,28,106,0.05)]">
        <h2 className="text-base font-bold text-brand-dark">
          Data Erasure & 1-Year Retention Controls
        </h2>
        <p className="text-sm text-text-secondary">
          Anonymizes personal data ({anonymizedId}) and clears secondary storage while preserving
          all placed Orders intact.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            disabled={isLoading}
            onClick={onSimulateRetention}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-brand-soft px-4 text-sm font-semibold text-brand-dark hover:bg-brand-lilac disabled:opacity-50 md:min-h-9"
          >
            <Clock className="h-4 w-4 shrink-0 text-brand-primary" />
            <span>Simulate 1-Year Retention Expiry</span>
          </button>
          <button
            type="button"
            disabled={isLoading || isErased}
            onClick={onExecuteErasure}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-accent-danger/30 bg-accent-danger-bg px-4 text-sm font-semibold text-accent-danger hover:bg-accent-danger/15 disabled:opacity-50 md:min-h-9"
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>{isErased ? `Erased (${anonymizedId})` : "Erase My Data"}</span>
          </button>
          <button
            type="button"
            onClick={downloadCertificate}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-primary/30 bg-surface-base px-4 text-sm font-semibold text-brand-primary hover:bg-brand-soft md:min-h-9"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Download Erasure Certificate</span>
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onSimulateThirdPartyShare}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-accent-warning/40 bg-accent-warning-bg px-4 text-sm font-semibold text-[#92400e] hover:bg-accent-warning/20 disabled:opacity-50 md:min-h-9"
          >
            <Share2 className="h-4 w-4 shrink-0" />
            <span>Third-Party Data Share Demo</span>
          </button>
        </div>

        {lastThirdPartyShare && (
          <div className="mt-2 flex flex-col gap-3 rounded-xl border border-accent-warning/40 bg-accent-warning-bg/60 p-4 text-xs text-text-primary">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-bold text-[#92400e]">
                THIRD-PARTY TRANSFER · {lastThirdPartyShare.transferId}
              </span>
              <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#92400e] ring-1 ring-accent-warning/30">
                {lastThirdPartyShare.partnerName}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg bg-white/85 p-2.5 ring-1 ring-accent-warning/20">
                <p className="text-[11px] font-semibold text-text-secondary">Data Exposed</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {lastThirdPartyShare.sharedFields.map((field) => (
                    <span
                      key={field}
                      className="rounded bg-accent-warning-bg px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#92400e]"
                    >
                      {field}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-white/85 p-2.5 ring-1 ring-accent-warning/20">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[11px] font-semibold text-text-secondary">Partner Received</p>
                  <span className="rounded-full bg-accent-warning-bg px-2 py-0.5 font-mono text-[10px] font-bold text-[#92400e]">
                    {lastThirdPartyShare.partnerEmailSent ? "GMAIL SENT" : "SIMULATED"}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-brand-dark break-all">
                  {lastThirdPartyShare.thirdPartyEmail}
                </p>
              </div>

              <div className="rounded-lg bg-white/85 p-2.5 ring-1 ring-accent-warning/20">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[11px] font-semibold text-text-secondary">User Breach Alert</p>
                  <span className="rounded-full bg-accent-success-bg px-2 py-0.5 font-mono text-[10px] font-bold text-accent-success">
                    {lastThirdPartyShare.userEmailSent ? "GMAIL SENT" : "SIMULATED"}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-brand-dark break-all">
                  {lastThirdPartyShare.userNotifiedEmail}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Section 3: Collapsible Audit Hash Chain & 2-Layer Storage Proof */}
      <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-base shadow-[0_4px_24px_rgba(47,28,106,0.05)]">
        <button
          type="button"
          aria-expanded={auditOpen}
          onClick={() => setAuditOpen((prev) => !prev)}
          className="flex min-h-11 w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-brand-soft/60"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {snapshot.chainValid ? (
              <ShieldCheck className="h-5 w-5 shrink-0 text-accent-success" />
            ) : (
              <ShieldAlert className="h-5 w-5 shrink-0 text-accent-danger" />
            )}
            <span className="text-sm font-bold text-brand-dark">
              Live Audit Hash Chain & 2-Layer Storage Proof
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                snapshot.chainValid
                  ? "bg-accent-success-bg text-accent-success"
                  : "bg-accent-danger-bg text-accent-danger"
              }`}
            >
              SHA-256: {snapshot.chainValid ? "VERIFIED" : "BROKEN"}
            </span>
          </div>
          {auditOpen ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-text-secondary" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-text-secondary" />
          )}
        </button>
        {auditOpen && (
          <div className="border-t border-border-subtle p-4">
            <TelemetryTabs snapshot={snapshot} />
          </div>
        )}
      </section>
    </div>
  );
}

