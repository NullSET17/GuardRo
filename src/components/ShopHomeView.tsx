"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Coffee,
  CupSoda,
  Flame,
  Search,
  Shirt,
  ShoppingCart,
  ShieldCheck,
  X,
} from "lucide-react";
import { SIGNATURE_PRODUCTS, type SignatureProduct } from "@/lib/mock-data";
import type { Product } from "@/types/domain";
import type { Language } from "./TopBar";

const FALLBACK_ICONS: Readonly<Record<string, typeof Coffee>> = {
  "SB-COFFEE-499": Coffee,
  "SB-KURTA-1299": Shirt,
  "SB-DIYA-799": Flame,
  "SB-CHAI-599": CupSoda,
};

interface ShopHomeViewProps {
  language: Language;
  isLoading: boolean;
  isErased: boolean;
  onQuickOrder: (product: Product) => void;
  onOpenPrivacy: () => void;
}

function localizedName(item: SignatureProduct, language: Language): string {
  if (language === "hi") return item.nameHi;
  if (language === "kn") return item.nameKn;
  return item.name;
}

function localizedCategory(item: SignatureProduct, language: Language): string {
  if (language === "hi") return item.categoryHi;
  if (language === "kn") return item.categoryKn;
  return item.category;
}

function localizedDescription(item: SignatureProduct, language: Language): string {
  if (language === "hi") return item.descriptionHi;
  if (language === "kn") return item.descriptionKn;
  return item.description;
}

export function ShopHomeView({
  language,
  isLoading,
  isErased,
  onQuickOrder,
  onOpenPrivacy,
}: ShopHomeViewProps) {
  const [query, setQuery] = useState("");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const trimmed = query.trim().toLowerCase();
  const filteredProducts = SIGNATURE_PRODUCTS.filter((item) => {
    if (!trimmed) return true;
    return (
      item.name.toLowerCase().includes(trimmed) ||
      item.nameHi.toLowerCase().includes(trimmed) ||
      item.nameKn.toLowerCase().includes(trimmed) ||
      item.category.toLowerCase().includes(trimmed) ||
      item.description.toLowerCase().includes(trimmed)
    );
  });

  const markImageFailed = (sku: string) => {
    setFailedImages((prev) => (prev[sku] ? prev : { ...prev, [sku]: true }));
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Centered Hero Banner */}
      <section className="bg-shopbharat-royal overflow-hidden rounded-3xl px-5 py-12 text-center text-white shadow-[0_16px_48px_rgba(30,16,66,0.22)] sm:px-10 md:py-16">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-1 text-xs font-semibold tracking-wide text-white/90 ring-1 ring-white/20">
            <ShieldCheck className="h-3.5 w-3.5 text-[#5eead4]" />
            {language === "hi"
              ? "ग्राहक-प्रथम पारदर्शी डेटा नियंत्रण"
              : language === "kn"
                ? "ಗ್ರಾಹಕ-ಮೊದಲ ಪಾರದರ್ಶಕ ಗೌಪ್ಯತೆ ನಿಯಂತ್ರಣ"
                : "Privacy-first Indian D2C shopping"}
          </span>

          <h1 className="text-3xl font-bold tracking-tight text-white break-words sm:text-4xl md:text-5xl">
            {language === "hi"
              ? "दस्तकारी भारतीय उत्पाद, आपकी शर्तों पर"
              : language === "kn"
                ? "ಭಾರತೀಯ ಕರಕುಶಲ ವಸ್ತುಗಳು, ನಿಮ್ಮ ವಿಶ್ವಾಸದೊಂದಿಗೆ"
                : "Handcrafted Indian essentials, built on trust"}
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
            {language === "hi"
              ? "सीधे भारतीय कारीगरों से खरीदारी करें और गोपनीयता सेटिंग्स से अपनी सहमति कभी भी नियंत्रित करें।"
              : language === "kn"
                ? "ಭಾರತೀಯ ಕುಶಲಕರ್ಮಿಗಳಿಂದ ನೇರವಾಗಿ ಖರೀದಿಸಿ ಮತ್ತು ನಿಮ್ಮ ಗೌಪ್ಯತೆ ಹಾಗೂ ಸಮ್ಮತಿಯನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಯಂತ್ರಿಸಿ."
                : "Shop direct from Indian makers with full control over your personal data, consent permissions, and order history."}
          </p>

          {/* Frosted Glass Pill Search Bar */}
          <div className="mt-3 flex w-full max-w-xl items-center gap-2 rounded-full border border-white/25 bg-white/10 p-1.5 shadow-[0_8px_32px_rgba(12,6,28,0.35)] backdrop-blur-md">
            <Search className="ml-3 h-5 w-5 shrink-0 text-white/80" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                language === "hi"
                  ? "कॉफ़ी, कुर्ता, दीया या चाय कुल्हड़ खोजें..."
                  : language === "kn"
                    ? "ಕಾಫಿ, ಕುರ್ತಾ, ದೀಪ ಅಥವಾ ಚಹಾ ಸೆಟ್ ಹುಡುಕಿ..."
                    : "Search Filter Coffee, Kurta, Brass Diya, Chai..."
              }
              aria-label="Search products"
              className="min-h-11 w-full min-w-0 bg-transparent px-1 text-base text-white placeholder:text-white/60 focus:outline-none md:min-h-9 md:text-sm"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white md:min-h-9 md:min-w-9"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setQuery((prev) => prev.trim())}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#1e1042] shadow-sm transition-colors hover:bg-white/90 md:min-h-9"
            >
              {language === "hi" ? "खोजें" : language === "kn" ? "ಹುಡುಕಿ" : "Search"}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenPrivacy}
            className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-white/85 underline-offset-4 hover:text-white hover:underline md:min-h-9"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {language === "hi"
                ? "अपनी गोपनीयता सेटिंग्स देखें"
                : language === "kn"
                  ? "ನಿಮ್ಮ ಗೌಪ್ಯತೆ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ನಿರ್ವಹಿಸಿ"
                  : "Manage your Privacy Settings"}
            </span>
          </button>
        </div>
      </section>

      {/* 4-Card Product Grid with 16:10 Real Photography */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-brand-dark">
              {language === "hi"
                ? "लोकप्रिय उत्पाद"
                : language === "kn"
                  ? "ವಿಶೇಷ ಸಂಗ್ರಹ"
                  : "Featured Collection"}
            </h2>
            <p className="text-sm text-text-secondary">
              {language === "hi"
                ? "एक क्लिक में ऑर्डर करें — सभी ऑर्डर आपके इतिहास में सुरक्षित रहते हैं।"
                : language === "kn"
                  ? "ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿ — ನಿಮ್ಮ ಆರ್ಡರ್ ದಾಖಲೆಗಳು ಸುರಕ್ಷಿತವಾಗಿರುತ್ತವೆ."
                  : "Instant 1-click orders. Your order records remain intact across privacy updates."}
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-text-secondary">
            {filteredProducts.length} / {SIGNATURE_PRODUCTS.length}{" "}
            {language === "hi" ? "उत्पाद" : language === "kn" ? "ಉತ್ಪನ್ನಗಳು" : "items"}
          </span>
        </div>

        {isErased && (
          <div className="rounded-xl border border-accent-warning/40 bg-accent-warning-bg px-4 py-3 text-sm text-text-primary">
            Personal data for this profile has been anonymized. Switch to another demo customer in
            the top bar to place new orders, or check Orders to view retained history.
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredProducts.map((item) => {
            const FallbackIcon = FALLBACK_ICONS[item.displaySku] ?? Coffee;
            const imageBroken = Boolean(failedImages[item.displaySku]);
            const title = localizedName(item, language);
            const category = localizedCategory(item, language);
            const description = localizedDescription(item, language);

            return (
              <article
                key={item.displaySku}
                className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-border-subtle bg-surface-base shadow-[0_4px_24px_rgba(47,28,106,0.05)] transition-all hover:-translate-y-0.5 hover:border-brand-primary/40 hover:shadow-[0_12px_32px_rgba(47,28,106,0.1)]"
              >
                <div className="flex flex-col">
                  <div className="p-3 pb-0">
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-brand-soft">
                      {!imageBroken ? (
                        <Image
                          src={item.imageUrl}
                          alt={title}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          onError={() => markImageFailed(item.displaySku)}
                          className="rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-brand-soft text-brand-primary">
                          <FallbackIcon className="h-12 w-12" strokeWidth={1.5} />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-dark">
                        {category}
                      </span>
                      <span className="font-mono text-[11px] text-text-secondary">
                        {item.displaySku}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-brand-dark break-words">{title}</h3>
                    <p className="text-sm leading-snug text-text-secondary break-words">
                      {description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border-subtle bg-surface-muted/60 px-4 py-3">
                  <span className="font-mono text-lg font-bold text-brand-dark">
                    ₹{item.priceInr.toLocaleString("en-IN")}
                  </span>
                  <button
                    type="button"
                    disabled={isLoading || isErased}
                    onClick={() =>
                      onQuickOrder({
                        sku: item.orderSku,
                        name: item.name,
                        nameHi: item.nameHi,
                        priceInr: item.priceInr,
                        imageUrl: item.imageUrl,
                      })
                    }
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 md:min-h-9"
                  >
                    <ShoppingCart className="h-4 w-4 shrink-0" />
                    <span>
                      {language === "hi"
                        ? "अभी खरीदें"
                        : language === "kn"
                          ? "ಈಗ ಖರೀದಿಸಿ"
                          : "Buy Now"}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {filteredProducts.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border-subtle bg-surface-base p-8 text-center">
            <p className="text-sm font-medium text-text-secondary">
              {language === "hi"
                ? "कोई उत्पाद नहीं मिला। कृपया दूसरी खोज आज़माएँ।"
                : language === "kn"
                  ? "ಯಾವುದೇ ಉತ್ಪನ್ನಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಬೇರೆ ಪದವನ್ನು ಹುಡುಕಿ."
                  : "No products match your search. Try clearing the filter."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

