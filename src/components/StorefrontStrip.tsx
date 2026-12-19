"use client";

import { ShoppingBag, Plus } from "lucide-react";
import { PRODUCTS } from "@/lib/mock-data";
import type { Product } from "@/types/domain";
import type { Language } from "./TopBar";

interface StorefrontStripProps {
  language: Language;
  ordersCount: number;
  isLoading: boolean;
  onQuickOrder: (product: Product) => void;
}

export function StorefrontStrip({
  language,
  ordersCount,
  isLoading,
  onQuickOrder,
}: StorefrontStripProps) {
  return (
    <section className="rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-lilac text-brand-primary">
            <ShoppingBag className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-brand-dark">ShopBharat Storefront Strip</h2>
            <p className="text-xs text-text-secondary">
              {language === "hi"
                ? "1-क्लिक ऑर्डर — लेयर 1 और लेयर 2 में डेटा लिखता है"
                : "1-click order writes to Layer 1 Postgres & Layer 2 Storage"}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center rounded-full bg-brand-lilac px-3 py-1 font-mono text-xs font-semibold text-brand-dark">
          {ordersCount} Active {ordersCount === 1 ? "Order" : "Orders"}
        </span>
      </div>

      <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
        {PRODUCTS.map((product) => (
          <li
            key={product.sku}
            className="flex min-w-0 flex-col justify-between gap-2 rounded-xl border border-border-subtle bg-brand-soft/60 p-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-brand-dark break-words">
                {language === "hi" ? product.nameHi : product.name}
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-text-secondary">
                ₹{product.priceInr.toLocaleString("en-IN")}
              </p>
            </div>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onQuickOrder(product)}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Quick Order</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
