"use client";

import { useEffect, useState } from "react";
import { Check, Square, Volume2 } from "lucide-react";
import { CONSENT_PURPOSES, KANNADA_CONSENT_COPY } from "@/lib/mock-data";
import {
  stopVoicePlayback,
  subscribeVoicePlayback,
  toggleVoicePlayback,
} from "@/lib/voice-reader";
import type { ConsentRecord, PurposeKey } from "@/types/domain";
import type { Language } from "./TopBar";

interface ConsentCardsProps {
  language: Language;
  consents: readonly ConsentRecord[];
  isLoading: boolean;
  onToggleConsent: (purpose: PurposeKey, nextGranted: boolean) => void;
}

export function ConsentCards({
  language,
  consents,
  isLoading,
  onToggleConsent,
}: ConsentCardsProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeVoicePlayback(setPlayingId);
    return () => {
      unsubscribe();
      stopVoicePlayback();
    };
  }, []);

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-brand-dark">
          {language === "hi" ? "उद्देश्य-वार सहमति नियंत्रण" : "Point-by-Point Purpose Consent"}
        </h2>
        <span className="font-mono text-xs text-text-secondary">No bundled consent</span>
      </div>

      <div className="flex flex-col gap-3">
        {CONSENT_PURPOSES.map((purpose) => {
          const record = consents.find((c) => c.purpose === purpose.key);
          const granted = record?.granted ?? false;
          const title =
            language === "kn"
              ? KANNADA_CONSENT_COPY[purpose.key].title
              : language === "hi"
                ? purpose.title.hi
                : purpose.title.en;
          const description =
            language === "kn"
              ? KANNADA_CONSENT_COPY[purpose.key].plainLanguage
              : language === "hi"
                ? purpose.plainLanguage.hi
                : purpose.plainLanguage.en;
          const trackId = `consent-card-${purpose.key}`;
          const isPlaying = playingId === trackId;

          return (
            <div
              key={purpose.key}
              className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-surface-base p-3.5 transition-colors hover:border-brand-primary/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-success-bg text-accent-success">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-brand-dark">{title}</h3>
                      <span className="rounded-md bg-brand-soft px-2 py-0.5 font-mono text-xs text-brand-dark">
                        {purpose.fields.join(", ")}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-text-secondary break-words">{description}</p>
                  </div>
                </div>

                <button
                  type="button"
                  aria-pressed={isPlaying}
                  aria-label={isPlaying ? `Stop reading ${title}` : `Read ${title} aloud`}
                  onClick={() =>
                    toggleVoicePlayback({
                      id: trackId,
                      language,
                      fallbackText: `${title}. ${description}`,
                    })
                  }
                  className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:ring-2 focus-visible:ring-brand-primary md:min-h-9 md:min-w-9 ${
                    isPlaying
                      ? "border-accent-danger/40 bg-accent-danger-bg text-accent-danger"
                      : "border-border-subtle bg-brand-soft text-brand-primary hover:bg-brand-lilac"
                  }`}
                >
                  {isPlaying ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-2.5">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                    granted
                      ? "bg-accent-success-bg text-accent-success"
                      : "bg-accent-danger-bg text-accent-danger"
                  }`}
                >
                  {granted ? "GRANTED" : "WITHDRAWN"}
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={granted}
                  disabled={isLoading}
                  onClick={() => onToggleConsent(purpose.key, !granted)}
                  className={`inline-flex min-h-11 items-center rounded-xl px-4 text-base font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm ${
                    granted
                      ? "border border-accent-danger/30 bg-accent-danger-bg text-accent-danger hover:bg-accent-danger/15"
                      : "bg-brand-primary text-white hover:bg-brand-primary-hover"
                  }`}
                >
                  {granted ? "Withdraw Consent" : "Grant Consent"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

