"use client";

import Link from "next/link";
import {
  Home,
  Languages,
  LogOut,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  User,
} from "lucide-react";
import type { CustomerId } from "@/types/domain";
import type { Language } from "./TopBar";

export type ShopTab = "home" | "orders" | "privacy";

interface ShopNavbarProps {
  activeTab: ShopTab;
  onSelectTab: (tab: ShopTab) => void;
  activeUserId: CustomerId | string;
  activeUserName: string;
  isErased: boolean;
  ordersCount: number;
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  onSwitchUser: () => void;
  isLoading: boolean;
}

const NEXT_LANGUAGE: Record<Language, Language> = { en: "hi", hi: "kn", kn: "en" };
const LANGUAGE_BADGE: Record<Language, string> = {
  en: "EN",
  hi: "हिन्दी",
  kn: "ಕನ್ನಡ",
};

export function ShopNavbar({
  activeTab,
  onSelectTab,
  activeUserId,
  activeUserName,
  isErased,
  ordersCount,
  language,
  onToggleLanguage,
  onSwitchUser,
  isLoading,
}: ShopNavbarProps) {
  const navItems: { id: ShopTab; label: string; icon: typeof Home; badge?: number }[] = [
    {
      id: "home",
      label: language === "hi" ? "होम" : language === "kn" ? "ಮುಖಪುಟ" : "Home",
      icon: Home,
    },
    {
      id: "orders",
      label: language === "hi" ? "ऑर्डर" : language === "kn" ? "ಆರ್ಡರ್‌ಗಳು" : "Orders",
      icon: Package,
      badge: ordersCount,
    },
    {
      id: "privacy",
      label:
        language === "hi"
          ? "गोपनीयता सेटिंग्स"
          : language === "kn"
            ? "ಗೌಪ್ಯತೆ ಸೆಟ್ಟಿಂಗ್‌ಗಳು"
            : "Privacy Settings",
      icon: ShieldCheck,
    },
  ];

  const badgeLabel = isErased
    ? `ANONYMIZED_${activeUserId.replace("user_", "")}`
    : `${activeUserName} • ${activeUserId}`;

  return (
    <header className="bg-shopbharat-royal sticky top-0 z-30 w-full border-b border-white/10 text-white shadow-[0_8px_32px_rgba(20,11,46,0.28)]">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: NammaCart Brand Logo */}
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl pr-2 text-left transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none md:min-h-9"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <ShoppingBag className="h-5 w-5 text-white" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-bold tracking-tight text-white">NammaCart</span>
            <span className="text-[11px] font-medium tracking-wide text-white/70">
              {language === "hi" ? "भारतीय D2C स्टोर" : "Indian D2C Store"}
            </span>
          </span>
        </button>

        {/* Center: Clean In-Page Nav Tabs */}
        <nav
          role="tablist"
          aria-label="NammaCart navigation"
          className="order-3 flex w-full flex-wrap items-center gap-1 rounded-xl bg-white/10 p-1 ring-1 ring-white/15 backdrop-blur-md md:order-2 md:w-auto"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(item.id)}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none md:min-h-9 md:flex-none ${
                  isActive
                    ? "bg-white text-[#241354] shadow-sm"
                    : "text-white/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {typeof item.badge === "number" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none ${
                      isActive ? "bg-[#ebe4ff] text-[#2f1c6a]" : "bg-white/20 text-white"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Active Customer Badge + Switch User + EN/HI + Breach Console */}
        <div className="order-2 flex flex-wrap items-center gap-2 md:order-3">
          <div className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 pl-3 pr-1 text-sm text-white ring-1 ring-white/20 backdrop-blur-md md:min-h-9">
            <User className="h-4 w-4 shrink-0 text-white/80" />
            <span className="max-w-[170px] truncate text-xs font-semibold sm:text-sm">
              {badgeLabel}
            </span>
            <button
              type="button"
              disabled={isLoading}
              onClick={onSwitchUser}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white/15 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none disabled:opacity-50 md:min-h-7"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Switch User</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => onToggleLanguage(NEXT_LANGUAGE[language])}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none disabled:opacity-50 md:min-h-9"
          >
            <Languages className="h-4 w-4 shrink-0" />
            <span>{LANGUAGE_BADGE[language]}</span>
          </button>

          <Link
            href="/incidents"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/5 px-3 text-sm font-medium text-white/90 backdrop-blur-md transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none md:min-h-9"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Breach Console</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

