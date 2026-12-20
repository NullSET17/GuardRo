"use client";

import { useId } from "react";

interface NammaCartLogoProps {
  size?: "sm" | "md" | "lg";
  variant?: "dark" | "light";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<NammaCartLogoProps["size"]>, string> = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
  lg: "h-12 w-12",
};

export function NammaCartLogo({
  size = "md",
  variant = "dark",
  className = "",
}: NammaCartLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgGradId = `nc-bg-${uid}`;
  const accentGradId = `nc-accent-${uid}`;

  const isLight = variant === "light";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ${SIZE_CLASSES[size]} ${
        isLight
          ? "shadow-[0_8px_20px_rgba(103,61,230,0.28)]"
          : "ring-1 ring-white/25 shadow-[0_6px_18px_rgba(12,6,28,0.35)]"
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
      >
        <defs>
          <linearGradient id={bgGradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C4DFF" />
            <stop offset="55%" stopColor="#4F25C7" />
            <stop offset="100%" stopColor="#261163" />
          </linearGradient>
          <linearGradient id={accentGradId} x1="22" y1="22" x2="35" y2="35" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>

        {/* Rounded Squircle Tile */}
        <rect width="40" height="40" rx="11" fill={`url(#${bgGradId})`} />
        <rect
          x="0.75"
          y="0.75"
          width="38.5"
          height="38.5"
          rx="10.25"
          stroke="white"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />

        {/* Stylized Cart + Monogram "N" Basket */}
        <path
          d="M8.5 12H12.2L14.4 23.2C14.65 24.45 15.75 25.35 17.02 25.35H27.4C28.55 25.35 29.55 24.58 29.85 23.46L31.7 16.5H13.4"
          stroke="white"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Inner "N" geometric fold inside cart */}
        <path
          d="M17.2 21.8V18.4L21.2 21.8V18.4"
          stroke="white"
          strokeOpacity="0.92"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Cart Wheels */}
        <circle cx="17.2" cy="29.4" r="1.9" fill="white" />
        <circle cx="26.8" cy="29.4" r="1.9" fill="white" />

        {/* GuardRO Privacy Shield Badge (bottom-right accent) */}
        <path
          d="M29.5 22.8L34.2 24.7V28.3C34.2 31.3 32.1 33.7 29.5 34.7C26.9 33.7 24.8 31.3 24.8 28.3V24.7L29.5 22.8Z"
          fill={`url(#${accentGradId})`}
          stroke="#1E1042"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M27.7 28.8L29.0 30.1L31.5 27.4"
          stroke="white"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
