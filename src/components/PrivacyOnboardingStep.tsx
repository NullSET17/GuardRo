"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Languages,
  ShieldCheck,
  ShoppingBag,
  Square,
  Volume2,
} from "lucide-react";
import {
  stopVoicePlayback,
  subscribeVoicePlayback,
  toggleVoicePlayback,
} from "@/lib/voice-reader";
import type { CustomerId, PurposeKey } from "@/types/domain";
import type { Language } from "./TopBar";

export interface OnboardingChoices {
  order_delivery: boolean;
  promotional_sms: boolean;
  click_analytics: boolean;
  termsAccepted: boolean;
}

interface PrivacyOnboardingStepProps {
  userId: CustomerId | string;
  userName: string;
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  onBack: () => void;
  onConfirm: (choices: OnboardingChoices) => void;
}

interface PolicyPoint {
  key: keyof OnboardingChoices;
  purposeCode?: PurposeKey;
  fields: string;
  title: Record<Language, string>;
  description: Record<Language, string>;
}

const POLICY_POINTS: readonly PolicyPoint[] = [
  {
    key: "order_delivery",
    purposeCode: "order_delivery",
    fields: "email, address",
    title: {
      en: "Order Delivery & Invoices",
      hi: "ऑर्डर डिलीवरी और चालान",
      kn: "ಆರ್ಡರ್ ಡೆಲಿವರಿ ಮತ್ತು ರಸೀದಿಗಳು",
    },
    description: {
      en: "Used only to ship your orders and send receipts.",
      hi: "केवल आपके ऑर्डर भेजने और रसीद उपलब्ध कराने के लिए उपयोग किया जाता है।",
      kn: "ನಿಮ್ಮ ಆರ್ಡರ್‌ಗಳನ್ನು ತಲುಪಿಸಲು ಮತ್ತು ರಸೀದಿ ಕಳುಹಿಸಲು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.",
    },
  },
  {
    key: "promotional_sms",
    purposeCode: "promotional_sms",
    fields: "phone",
    title: {
      en: "Promotional SMS & Offers",
      hi: "प्रचार एसएमएस और ऑफ़र",
      kn: "ಪ್ರಚಾರ ಎಸ್‌ಎಂಎಸ್ ಮತ್ತು ಕೊಡುಗೆಗಳು",
    },
    description: {
      en: "Used to send discount alerts via SMS (optional).",
      hi: "एसएमएस के ज़रिए छूट और ऑफ़र अलर्ट भेजने के लिए (वैकल्पिक)।",
      kn: "ಎಸ್‌ಎಂಎಸ್ ಮೂಲಕ ರಿಯಾಯಿತಿ ಕೊಡುಗೆಗಳನ್ನು ಕಳುಹಿಸಲು (ಐಚ್ಛಿಕ).",
    },
  },
  {
    key: "click_analytics",
    purposeCode: "click_analytics",
    fields: "analytics_events",
    title: {
      en: "Browsing & Click Analytics",
      hi: "ब्राउज़िंग और क्लिक एनालिटिक्स",
      kn: "ಬ್ರೌಸಿಂಗ್ ಮತ್ತು ಕ್ಲಿಕ್ ವಿಶ್ಲೇಷಣೆ",
    },
    description: {
      en: "Used to track store clicks in secondary cache (optional).",
      hi: "सेकंडरी कैश में स्टोर क्लिक ट्रैक करने के लिए (वैकल्पिक)।",
      kn: "ಸೆಕೆಂಡರಿ ಕ್ಯಾಶ್‌ನಲ್ಲಿ ಸ್ಟೋರ್ ಕ್ಲಿಕ್‌ಗಳನ್ನು ದಾಖಲಿಸಲು (ಐಚ್ಛಿಕ).",
    },
  },
  {
    key: "termsAccepted",
    fields: "terms",
    title: {
      en: "Terms & Conditions of Service",
      hi: "सेवा की नियम एवं शर्तें",
      kn: "ಸೇವಾ ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು",
    },
    description: {
      en: "Standard NammaCart purchase and return terms.",
      hi: "NammaCart की मानक खरीद और रिटर्न शर्तें।",
      kn: "NammaCart ನ ಪ್ರಮಾಣಿತ ಖರೀದಿ ಮತ್ತು ರಿಟರ್ನ್ ನಿಯಮಗಳು.",
    },
  },
];

const FOOTER_DISCLAIMER =
  "Guidance tool only — does not certify legal compliance. Cannot remotely erase data copies already transferred to external third parties.";

const VOICE_TRACK_ID = "onboarding-privacy-readout";

export function PrivacyOnboardingStep({
  userId,
  userName,
  language,
  onToggleLanguage,
  onBack,
  onConfirm,
}: PrivacyOnboardingStepProps) {
  const [choices, setChoices] = useState<OnboardingChoices>({
    order_delivery: false,
    promotional_sms: false,
    click_analytics: false,
    termsAccepted: false,
  });
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    setChoices({
      order_delivery: false,
      promotional_sms: false,
      click_analytics: false,
      termsAccepted: false,
    });
    stopVoicePlayback();
  }, [userId]);

  useEffect(() => {
    const unsubscribe = subscribeVoicePlayback(setPlayingId);
    return () => {
      unsubscribe();
      stopVoicePlayback();
    };
  }, []);

  const isPlaying = playingId === VOICE_TRACK_ID;

  const toggle = (key: keyof OnboardingChoices) => {
    setChoices((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLanguageChange = (nextLang: Language) => {
    stopVoicePlayback();
    onToggleLanguage(nextLang);
  };

  const handleVoiceToggle = () => {
    const intro =
      language === "hi"
        ? "NammaCart की गोपनीयता नीति और शर्तें। सभी विकल्प डिफ़ॉल्ट रूप से अनचयनित हैं।"
        : language === "kn"
          ? "NammaCart ಗೌಪ್ಯತೆ ನೀತಿ ಮತ್ತು ನಿಯಮಗಳು. ಎಲ್ಲಾ ಆಯ್ಕೆಗಳು ಪೂರ್ವನಿಯೋಜಿತವಾಗಿ ಆಯ್ಕೆಯಾಗದೆ ಪ್ರಾರಂಭವಾಗುತ್ತವೆ."
          : "NammaCart Privacy Policy and Terms. Every option starts unselected by default.";
    const lines = POLICY_POINTS.map((p) => `${p.title[language]}. ${p.description[language]}`);
    toggleVoicePlayback({
      id: VOICE_TRACK_ID,
      language,
      fallbackText: [intro, ...lines].join(" "),
    });
  };

  return (
    <div className="bg-shopbharat-royal flex min-h-dvh flex-col text-white">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="inline-flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <ShoppingBag className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-bold tracking-tight text-white">NammaCart</span>
        </div>

        <button
          type="button"
          onClick={() => {
            stopVoicePlayback();
            onBack();
          }}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur-md transition-colors hover:bg-white/20 md:min-h-9"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Switch User</span>
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6">
        <section className="w-full max-w-2xl rounded-3xl border border-white/15 bg-white p-6 text-text-primary shadow-[0_24px_80px_rgba(12,6,28,0.55)] sm:p-8">
          <div className="flex flex-col gap-3 border-b border-border-subtle pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f5ff] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#3b1d8c]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Step 2 of 3 · {userName} ({userId})
              </span>
              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#1e1042]">
                {language === "hi"
                  ? "गोपनीयता नीति और शर्तें"
                  : language === "kn"
                    ? "ಗೌಪ್ಯತೆ ನೀತಿ ಮತ್ತು ನಿಯಮಗಳು"
                    : "Privacy Policy & Terms"}
              </h1>
              <p className="mt-1 text-sm text-text-secondary">
                {language === "hi"
                  ? "सभी चेकबॉक्स डिफ़ॉल्ट रूप से अनचयनित हैं। केवल वही चुनें जिसकी आप अनुमति देना चाहते हैं।"
                  : language === "kn"
                    ? "ಎಲ್ಲಾ ಚೆಕ್‌ಬಾಕ್ಸ್‌ಗಳು ಪೂರ್ವನಿಯೋಜಿತವಾಗಿ ಆಯ್ಕೆಯಾಗಿಲ್ಲ. ನೀವು ಅನುಮತಿಸಲು ಬಯಸುವ ಆಯ್ಕೆಗಳನ್ನು ಮಾತ್ರ ಆರಿಸಿ."
                    : "All checkboxes start unselected by default. Select only the permissions you want to allow."}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Language"
                className="inline-flex rounded-xl border border-border-subtle bg-[#f4f5ff] p-1"
              >
                {(
                  [
                    ["en", "EN"],
                    ["hi", "हिन्दी"],
                    ["kn", "ಕನ್ನಡ"],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleLanguageChange(code)}
                    className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                      language === code
                        ? "bg-[#673de6] text-white"
                        : "text-[#2f1c6a] hover:bg-[#ebe4ff]"
                    }`}
                  >
                    {code === "en" && <Languages className="h-3.5 w-3.5 shrink-0" />}
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleVoiceToggle}
                aria-pressed={isPlaying}
                aria-label={isPlaying ? "Stop voice readout" : "Listen to privacy policy"}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors md:min-h-9 ${
                  isPlaying
                    ? "border-accent-danger/40 bg-accent-danger-bg text-accent-danger hover:bg-accent-danger/15"
                    : "border-[#673de6]/30 bg-[#f4f5ff] text-[#673de6] hover:bg-[#ebe4ff]"
                }`}
              >
                {isPlaying ? (
                  <Square className="h-3.5 w-3.5 shrink-0 fill-current" />
                ) : (
                  <Volume2 className="h-4 w-4 shrink-0" />
                )}
                <span>{isPlaying ? "Stop Voice" : "Listen"}</span>
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3">
            {POLICY_POINTS.map((point) => {
              const checked = choices[point.key];
              const inputId = `consent-${point.key}`;
              return (
                <label
                  key={point.key}
                  htmlFor={inputId}
                  className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition-colors ${
                    checked
                      ? "border-[#673de6] bg-[#f4f5ff]"
                      : "border-border-subtle bg-[#f8f9fd]/70 hover:border-[#673de6]/40"
                  }`}
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(point.key)}
                    className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-[#673de6]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#1e1042]">
                        {point.title[language]}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-text-secondary ring-1 ring-border-subtle">
                        {point.fields}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-text-secondary break-words">
                      {point.description[language]}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-border-subtle pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono text-xs text-text-secondary">
              Each choice is logged individually to the SHA-256 chain.
            </p>
            <button
              type="button"
              onClick={() => {
                stopVoicePlayback();
                onConfirm(choices);
              }}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#673de6] px-6 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(103,61,230,0.32)] transition-colors hover:bg-[#5025d1] focus-visible:ring-2 focus-visible:ring-[#673de6] focus-visible:outline-none md:min-h-11"
            >
              <span>
                {language === "hi"
                  ? "विकल्प सहेजें और स्टोर खोलें"
                  : language === "kn"
                    ? "ಆಯ್ಕೆಗಳನ್ನು ದೃಢೀಕರಿಸಿ ಸ್ಟೋರ್ ಪ್ರವೇಶಿಸಿ"
                    : "Confirm Choices & Enter Store"}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-4xl border-t border-white/10 px-4 py-4 text-center text-xs text-white/65 break-words sm:px-6">
        {FOOTER_DISCLAIMER}
      </footer>
    </div>
  );
}

