"use client";

import Link from "next/link";
import {
  ArrowRight,
  Languages,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  User,
} from "lucide-react";
import type { CustomerId } from "@/types/domain";
import type { Language } from "./TopBar";

interface DemoLoginStepProps {
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  onSelectDemoUser: (userId: CustomerId) => void;
}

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
  onToggleLanguage,
  onSelectDemoUser,
}: DemoLoginStepProps) {
  return (
    <div className="bg-shopbharat-royal flex min-h-dvh flex-col text-white">
      {/* Minimal Top Bar */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="inline-flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <ShoppingBag className="h-5 w-5 text-white" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-bold tracking-tight text-white">ShopBharat</span>
            <span className="text-[11px] font-medium text-white/70">
              {language === "hi" ? "भारतीय D2C स्टोर" : "Indian D2C Store"}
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

      {/* Centered Fast Demo Login Card */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <section className="w-full max-w-md rounded-3xl border border-white/15 bg-white p-6 text-text-primary shadow-[0_24px_80px_rgba(12,6,28,0.55)] sm:p-8">
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f3ecff] text-[#3b1d8c] ring-1 ring-[#673de6]/20">
              <ShoppingBag className="h-6 w-6" />
            </span>

            <span className="mt-4 rounded-full bg-[#f4f5ff] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#3b1d8c]">
              Step 1 of 3 · Fast Demo Login
            </span>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#1e1042]">
              {language === "hi" ? "ShopBharat में साइन इन करें" : "Welcome to ShopBharat"}
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              {language === "hi"
                ? "बिना पासवर्ड के एक क्लिक में डेमो खाते से आगे बढ़ें और अपनी गोपनीयता सेटिंग्स चुनें।"
                : "Choose a demo customer to continue instantly with no password required. Next, you will review point-by-point privacy choices."}
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => onSelectDemoUser("user_402")}
              className="inline-flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl bg-[#673de6] px-5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(103,61,230,0.35)] transition-colors hover:bg-[#5025d1] focus-visible:ring-2 focus-visible:ring-[#673de6] focus-visible:outline-none"
            >
              <span>Continue as Ananya Kulkarni (user_402)</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>

            <div className="flex items-center gap-2 py-1">
              <span className="h-px flex-1 bg-border-subtle" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-text-secondary">
                Other Demo Accounts
              </span>
              <span className="h-px flex-1 bg-border-subtle" />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onSelectDemoUser("user_108")}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-[#f8f9fd] px-3 text-xs font-semibold text-[#1e1042] transition-colors hover:border-[#673de6]/40 hover:bg-[#f4f5ff] focus-visible:ring-2 focus-visible:ring-[#673de6] focus-visible:outline-none"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#673de6]" />
                <span>Rohan Verma (user_108)</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectDemoUser("user_315")}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-[#f8f9fd] px-3 text-xs font-semibold text-[#1e1042] transition-colors hover:border-[#673de6]/40 hover:bg-[#f4f5ff] focus-visible:ring-2 focus-visible:ring-[#673de6] focus-visible:outline-none"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#673de6]" />
                <span>Meera Nair (user_315)</span>
              </button>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-text-secondary">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#00b090]" />
            <span>
              {language === "hi"
                ? "कोई पूर्व-चयनित सहमति नहीं — अगली स्क्रीन पर स्वयं चुनें"
                : "No pre-ticked consents — you decide on the next screen"}
            </span>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-7xl border-t border-white/10 px-4 py-4 text-center text-xs text-white/65 break-words sm:px-6">
        {FOOTER_DISCLAIMER}
      </footer>
    </div>
  );
}
