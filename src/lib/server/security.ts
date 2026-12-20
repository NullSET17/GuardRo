import "server-only";

import type { ApiResponse } from "@/types/api";
import { NextResponse } from "next/server";

/** Hard caps (Pillar 2.6 / 3.3). */
export const MAX_TEXT_CHARS = 10_000;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const ALLOWED_UPLOAD_MIME = ["application/pdf", "image/png", "image/jpeg", "text/plain"] as const;

/** Safe client IP extraction. NEVER use request.ip. */
export function getClientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
}

/** Success envelope. */
export function ok<T>(data: T, status = 200): NextResponse<ApiResponse<T>> {
  return NextResponse.json({ success: true, data }, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Sanitized error envelope (Pillar 3.7). `message` MUST be a static, human-safe string —
 * never pass error.message, SQL errors, stack traces or file paths.
 */
export function fail<T = never>(
  status: number,
  message: string,
  extraHeaders: Record<string, string> = {},
  data?: T,
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    { success: false, error: message, ...(data !== undefined ? { data } : {}) },
    { status, headers: { "Cache-Control": "no-store", ...extraHeaders } },
  );
}

/** Log full detail server-side only; return nothing to the client. */
export function logServerError(scope: string, err: unknown): void {
  const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  console.error(`[GuardRO:${scope}]`, detail);
}

/* ------------------------------ SSRF guard ------------------------------ */

function isBlockedIPv4(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isBlockedIPv6(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === "::" ||
    h === "::1" ||
    h.startsWith("fc") ||
    h.startsWith("fd") ||
    h.startsWith("fe80") ||
    h.startsWith("::ffff:")
  );
}

/**
 * Pillar 3.4 — https:// only; blocks localhost, 127.0.0.1, 0.0.0.0, private/link-local/CGNAT ranges,
 * embedded credentials and non-default ports. Note: also resolve DNS server-side before fetching
 * if a hostname could rebind to a private address.
 */
export function validatePublicHttpsUrl(raw: string): { ok: true; url: URL } | { ok: false; error: string } {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, error: "Invalid URL." };
  }
  if (url.protocol !== "https:") return { ok: false, error: "Only https:// URLs are allowed." };
  if (url.username || url.password) return { ok: false, error: "Credentials in URLs are not allowed." };
  if (url.port && url.port !== "443") return { ok: false, error: "Non-standard ports are not allowed." };

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "127.0.0.1" ||
    isBlockedIPv4(host) ||
    (host.includes(":") && isBlockedIPv6(host))
  ) {
    return { ok: false, error: "Private or local network addresses are not allowed." };
  }
  return { ok: true, url };
}

/* ---------------------------- Upload guard ---------------------------- */

/** Pillar 2.6 — check size + MIME BEFORE calling file.arrayBuffer(). */
export function validateUpload(file: File): { ok: true } | { ok: false; status: 413 | 415; error: string } {
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, status: 413, error: "File exceeds the 4MB limit." };
  if (!(ALLOWED_UPLOAD_MIME as readonly string[]).includes(file.type)) {
    return { ok: false, status: 415, error: "Unsupported file type." };
  }
  return { ok: true };
}

/* ------------------------- Safe JSON body parse ------------------------- */

/** Reads JSON body without throwing; caps raw size. Validate the result with zod afterwards. */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    const text = await request.text();
    if (text.length > MAX_TEXT_CHARS * 2) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

