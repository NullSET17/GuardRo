"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Languages,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
} from "lucide-react";
import type { CustomerId } from "@/types/domain";
import type { Language } from "./TopBar";

export interface DemoLoginProfile {
  userId: CustomerId;
  isCustomUser: boolean;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
}

interface DemoLoginStepProps {
  language: Language;
  isLoading?: boolean;
  onToggleLanguage: (lang: Language) => void;
  onSyncPreset?: (profile: DemoLoginProfile) => void;
  onContinue: (profile: DemoLoginProfile) => void;
}

const DEMO_PROFILES: Record<CustomerId, Omit<DemoLoginProfile, "isCustomUser">> = {
  user_402: {
    userId: "user_402",
    customerName: "Ananya Kulkarni",
    customerPhone: "+91 99999 12402",
    customerEmail: "vinayss8147@gmail.com",
  },
  user_108: {
    userId: "user_108",
    customerName: "Rohan Verma",
    customerPhone: "+91 99999 12108",
    customerEmail: "ramogh38@gmail.com",
  },
  user_315: {
    userId: "user_315",
    customerName: "Meera Nair",
    customerPhone: "+91 99999 12315",
    customerEmail: "vinayakumarkulageri@gmail.com",
  },
};

const NEXT_LANGUAGE: Record<Language, Language> = { en: "hi", hi: "kn", kn: "en" };
const LANGUAGE_LABEL: Record<Language, string> = {
  en: "EN · हिन्दी · ಕನ್ನಡ",
  hi: "हिन्दी · ಕನ್ನಡ · EN",
  kn: "ಕನ್ನಡ · EN · हिन्दी",
};

const FOOTER_DISCLAIMER =
  "Guidance tool only — does not certify legal compliance. Cannot remotely erase data copies already transferred to external third parties.";

export function DemoLoginStep({
  language,
  isLoading = false,
  onToggleLanguage,
  onSyncPreset,
  onContinue,
}: DemoLoginStepProps) {
  const [selectedUserId, setSelectedUserId] = useState<CustomerId>("user_402");
  const [customerName, setCustomerName] = useState(DEMO_PROFILES.user_402.customerName);
  const [customerPhone, setCustomerPhone] = useState(DEMO_PROFILES.user_402.customerPhone);
  const [customerEmail, setCustomerEmail] = useState(DEMO_PROFILES.user_402.customerEmail);

  const applyDemoProfile = (userId: CustomerId) => {
    const profile = DEMO_PROFILES[userId];
    setSelectedUserId(profile.userId);
    setCustomerName(profile.customerName);
    setCustomerPhone(profile.customerPhone);
    setCustomerEmail(profile.customerEmail);
    onSyncPreset?.({ ...profile, isCustomUser: false });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const preset = DEMO_PROFILES[selectedUserId];
    const cleanEmail = customerEmail.trim() || preset.customerEmail;
    const isCustomUser = cleanEmail.toLowerCase() !== preset.customerEmail.toLowerCase();
    onContinue({
      userId: selectedUserId,
      isCustomUser,
      customerName: customerName.trim() || preset.customerName,
      customerPhone: customerPhone.trim() || preset.customerPhone,
      customerEmail: cleanEmail,
    });
  };

  return (
    <div className="bg-shopbharat-royal flex min-h-dvh flex-col text-white">
      {/* Minimal Top Bar */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="inline-flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <ShoppingBag className="h-5 w-5 text-white" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-bold tracking-tight text-white">NammaCart</span>
            <span className="text-[11px] font-medium text-white/70">
              {language === "hi"
                ? "भारतीय D2C स्टोर"
                : language === "kn"
                  ? "ಭಾರತೀಯ D2C ಸ್ಟೋರ್"
                  : "Indian D2C Store"}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleLanguage(NEXT_LANGUAGE[language])}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur-md transition-colors hover:bg-white/20 md:min-h-9"
          >
            <Languages className="h-4 w-4 shrink-0" />
            <span>{LANGUAGE_LABEL[language]}</span>
          </button>
          <Link
            href="/incidents"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3.5 text-sm font-medium text-white/90 backdrop-blur-md transition-colors hover:bg-white/15 hover:text-white md:min-h-9"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Breach Console</span>
          </Link>
        </div>
      </header>

      {/* Centered Customer Login Card */}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <section className="w-full max-w-lg rounded-3xl border border-white/15 bg-white p-6 text-text-primary shadow-[0_24px_80px_rgba(12,6,28,0.55)] sm:p-8">
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f3ecff] text-[#3b1d8c] ring-1 ring-[#673de6]/20">
              <ShoppingBag className="h-6 w-6" />
            </span>

            <span className="mt-3 rounded-full bg-[#f4f5ff] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#3b1d8c]">
              Step 1 of 3 · Customer Sign-In
            </span>

            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#1e1042]">
              {language === "hi"
                ? "NammaCart में साइन इन करें"
                : language === "kn"
                  ? "NammaCart ಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ"
                  : "Welcome to NammaCart"}
            </h1>

            <p className="mt-1.5 text-sm text-text-secondary">
              Use Fast Demo Auto-Fill or enter any custom Name, Phone, and Email to persist your
              profile and receive live Gmail &amp; Telegram alerts.
            </p>
          </div>

          {/* Fast Demo Auto-Fill Chips */}
          <div className="mt-5 flex flex-col gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              <Sparkles className="h-3.5 w-3.5 text-[#673de6]" />
              Fast Demo Auto-Fill
            </span>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => applyDemoProfile("user_402")}
              className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors disabled:opacity-50 ${
                selectedUserId === "user_402"
                  ? "border-[#673de6] bg-[#f4f5ff] text-[#1e1042]"
                  : "border-border-subtle bg-[#f8f9fd] text-text-primary hover:border-[#673de6]/40"
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1e1042]">Ananya Kulkarni</p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-text-secondary">
                  +91 99999 12402 · vinayss8147@gmail.com
                </p>
              </div>
              <span className="shrink-0 rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#673de6] ring-1 ring-[#673de6]/20">
                user_402
              </span>
            </button>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => applyDemoProfile("user_108")}
                className={`inline-flex min-h-11 flex-col items-start justify-center rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors disabled:opacity-50 md:min-h-9 ${
                  selectedUserId === "user_108"
                    ? "border-[#673de6] bg-[#f4f5ff] text-[#1e1042]"
                    : "border-border-subtle bg-[#f8f9fd] text-text-primary hover:border-[#673de6]/40"
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5 shrink-0 text-[#673de6]" />
                  <span>Rohan Verma (user_108)</span>
                </span>
                <span className="mt-0.5 font-mono text-[11px] font-normal text-text-secondary break-all">
                  ramogh38@gmail.com
                </span>
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => applyDemoProfile("user_315")}
                className={`inline-flex min-h-11 flex-col items-start justify-center rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors disabled:opacity-50 md:min-h-9 ${
                  selectedUserId === "user_315"
                    ? "border-[#673de6] bg-[#f4f5ff] text-[#1e1042]"
                    : "border-border-subtle bg-[#f8f9fd] text-text-primary hover:border-[#673de6]/40"
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5 shrink-0 text-[#673de6]" />
                  <span>Meera Nair (user_315)</span>
                </span>
                <span className="mt-0.5 font-mono text-[11px] font-normal text-text-secondary break-all">
                  vinayakumarkulageri@gmail.com
                </span>
              </button>
            </div>
          </div>

          {/* Full Name, Phone Number & Email Address Form */}
          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[#1e1042]">Full Name</span>
              <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-[#f8f9fd] px-3 focus-within:border-[#673de6] focus-within:bg-white">
                <User className="h-4 w-4 shrink-0 text-text-secondary" />
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ananya Kulkarni"
                  className="min-h-11 w-full min-w-0 bg-transparent text-base text-text-primary placeholder:text-text-secondary/60 focus:outline-none md:min-h-9 md:text-sm"
                />
              </div>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#1e1042]">Phone Number</span>
                <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-[#f8f9fd] px-3 focus-within:border-[#673de6] focus-within:bg-white">
                  <Phone className="h-4 w-4 shrink-0 text-text-secondary" />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 99999 12402"
                    className="min-h-11 w-full min-w-0 bg-transparent text-base text-text-primary placeholder:text-text-secondary/60 focus:outline-none md:min-h-9 md:text-sm"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#1e1042]">Email Address</span>
                <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-[#f8f9fd] px-3 focus-within:border-[#673de6] focus-within:bg-white">
                  <Mail className="h-4 w-4 shrink-0 text-text-secondary" />
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="min-h-11 w-full min-w-0 bg-transparent text-base text-text-primary placeholder:text-text-secondary/60 focus:outline-none md:min-h-9 md:text-sm"
                  />
                </div>
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 inline-flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl bg-[#673de6] px-5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(103,61,230,0.35)] transition-colors hover:bg-[#5025d1] focus-visible:ring-2 focus-visible:ring-[#673de6] focus-visible:outline-none disabled:opacity-50"
            >
              <span>{isLoading ? "Saving profile..." : "Continue to Privacy & Terms"}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-text-secondary">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#00b090]" />
            <span>No pre-ticked consents — you decide on the next screen</span>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-7xl border-t border-white/10 px-4 py-4 text-center text-xs text-white/65 break-words sm:px-6">
        {FOOTER_DISCLAIMER}
      </footer>
    </div>
  );
}

