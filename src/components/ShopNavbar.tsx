"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Home,
  Languages,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  User,
} from "lucide-react";
import { DEMO_SAMPLES } from "@/lib/mock-data";
import type { CustomerId } from "@/types/domain";
import type { Language } from "./TopBar";

export type ShopTab = "home" | "orders" | "privacy";

interface ShopNavbarProps {
  activeTab: ShopTab;
  onSelectTab: (tab: ShopTab) => void;
  activeUserId: CustomerId;
  activeUserName: string;
  isErased: boolean;
  ordersCount: number;
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  onSelectUser: (userId: CustomerId) => void;
  isLoading: boolean;
}

export function ShopNavbar({
  activeTab,
  onSelectTab,
  activeUserId,
  activeUserName,
  isErased,
  ordersCount,
  language,
  onToggleLanguage,
  onSelectUser,
  isLoading,
}: ShopNavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems: { id: ShopTab; label: string; icon: typeof Home; badge?: number }[] = [
    { id: "home", label: language === "hi" ? "होम" : "Home", icon: Home },
    {
      id: "orders",
      label: language === "hi" ? "ऑर्डर" : "Orders",
      icon: Package,
      badge: ordersCount,
    },
    {
      id: "privacy",
      label: language === "hi" ? "गोपनीयता सेटिंग्स" : "Privacy Settings",
      icon: ShieldCheck,
    },
  ];

  return (
    <header className="bg-shopbharat-royal sticky top-0 z-30 w-full border-b border-white/10 text-white shadow-[0_8px_32px_rgba(20,11,46,0.28)]">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: ShopBharat Brand Logo */}
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl pr-2 text-left transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none md:min-h-9"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <ShoppingBag className="h-5 w-5 text-white" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-bold tracking-tight text-white">ShopBharat</span>
            <span className="text-[11px] font-medium tracking-wide text-white/70">
              {language === "hi" ? "भारतीय D2C स्टोर" : "Indian D2C Store"}
            </span>
          </span>
        </button>

        {/* Center: Clean In-Page Nav Tabs */}
        <nav
          role="tablist"
          aria-label="ShopBharat navigation"
          className="order-3 flex w-full flex-wrap items-center gap-1 rounded-xl bg-white/10 p-1 ring-1 ring-white/15 md:order-2 md:w-auto"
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

        {/* Right: Customer Switcher, EN/HI Toggle & Breach Console Link */}
        <div className="order-2 flex flex-wrap items-center gap-2 md:order-3">
          <div className="relative">
            <button
              type="button"
              disabled={isLoading}
              aria-expanded={menuOpen}
              aria-haspopup="listbox"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-3 text-sm font-medium text-white ring-1 ring-white/20 transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none disabled:opacity-50 md:min-h-9"
            >
              <User className="h-4 w-4 shrink-0 text-white/80" />
              <span className="max-w-[140px] truncate">
                {isErased ? `ANONYMIZED_${activeUserId.replace("user_", "")}` : activeUserName}
              </span>
              <span className="hidden font-mono text-xs text-white/70 sm:inline">
                • {activeUserId}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-white/75" />
            </button>

            {menuOpen && (
              <div
                role="listbox"
                aria-label="Switch active customer"
                className="absolute right-0 mt-2 w-64 rounded-xl border border-border-subtle bg-white p-1.5 text-text-primary shadow-xl"
              >
                <p className="px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                  Demo Customers
                </p>
                {DEMO_SAMPLES.map((sample) => {
                  const selected = sample.id === activeUserId;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onSelectUser(sample.id);
                        setMenuOpen(false);
                      }}
                      className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-sm transition-colors md:min-h-9 ${
                        selected
                          ? "bg-brand-lilac font-semibold text-brand-dark"
                          : "text-text-primary hover:bg-brand-soft"
                      }`}
                    >
                      <span className="truncate">{sample.snapshot.customer.fullName}</span>
                      <span className="font-mono text-xs text-text-secondary">{sample.id}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => onToggleLanguage(language === "en" ? "hi" : "en")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-sm font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none disabled:opacity-50 md:min-h-9"
          >
            <Languages className="h-4 w-4 shrink-0" />
            <span>{language === "en" ? "EN / हिन्दी" : "हिन्दी / EN"}</span>
          </button>

          <Link
            href="/incidents"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/25 px-3 text-sm font-medium text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none md:min-h-9"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Breach Console</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
