import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

/**
 * OWNER: Person C. MUST remain a Server Component (no "use client").
 * <Toaster /> is itself a client leaf exported by sonner.
 */
export const metadata: Metadata = {
  title: {
    default: "GuardRO — Real-Time Privacy Governance for ShopBharat",
    template: "%s · GuardRO",
  },
  description:
    "GuardRO is drop-in privacy governance middleware: purpose-by-purpose consent, live action blocking, SHA-256 hash-chained ledger, FK-safe 2-layer erasure and breach scoping — demoed on the ShopBharat D2C store. Guidance tool only — does not certify legal compliance.",
  applicationName: "GuardRO",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
  themeColor: "#f8f9fd",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-dvh bg-surface-muted text-text-primary antialiased">
        {children}
        <Toaster theme="light" position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
