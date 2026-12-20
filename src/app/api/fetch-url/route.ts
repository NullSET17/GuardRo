import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok, readJsonBody } from "@/lib/server/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/fetch-url
 * SSRF-safe external privacy-policy & webhook endpoint inspector.
 * Enforces IP rate limiting, zod validation, https:// only, strict loopback/private/metadata
 * IPv4+IPv6+DNS-rebinding blocking, redirect re-validation, 6000ms AbortController timeout,
 * 100KB body cap, and plain-text HTML stripping (<= 4000 chars).
 */

const FETCH_TIMEOUT_MS = 6_000;
const MAX_RESPONSE_BYTES = 100_000;
const MAX_EXTRACTED_CHARS = 4_000;
const MAX_REDIRECTS = 2;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const SSRF_BLOCKED_MSG = "Blocked by SSRF Guard: Only public https:// URLs are permitted.";
const GUIDANCE_NOTICE = "Guidance tool only — does not certify legal compliance.";

const FetchUrlSchema = z.object({
  url: z.string().trim().min(8).max(2048),
});

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
  "169.254.169.254",
  "metadata.google.internal",
  "metadata.goog",
]);

function isBlockedIPv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const a = parts[0] ?? 0;
  const b = parts[1] ?? 0;
  return (
    a === 0 || // 0.0.0.0/8
    a === 10 || // 10.0.0.0/8
    (a === 100 && b >= 64 && b <= 127) || // 100.64.0.0/10 (CGNAT)
    a === 127 || // 127.0.0.0/8 (loopback)
    (a === 169 && b === 254) || // 169.254.0.0/16 (link-local & cloud metadata)
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
    (a === 192 && b === 168) || // 192.168.0.0/16
    (a === 198 && (b === 18 || b === 19)) || // 198.18.0.0/15 (benchmark)
    a >= 224 // multicast & reserved
  );
}

function isBlockedIPv6(rawIp: string): boolean {
  const h = rawIp.toLowerCase();
  if (h === "::" || h === "::1") return true;
  if (h.startsWith("::ffff:")) return true; // block all IPv4-mapped IPv6 addresses
  if (h.startsWith("fc") || h.startsWith("fd")) return true; // fc00::/7
  if (/^fe[89ab]/.test(h)) return true; // fe80::/10
  return false;
}

function isBlockedIpAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isBlockedIPv4(ip);
  if (version === 6) return isBlockedIPv6(ip);
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const normalized = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!normalized) return true;
  if (BLOCKED_HOSTNAMES.has(hostname.toLowerCase()) || BLOCKED_HOSTNAMES.has(normalized)) {
    return true;
  }
  if (
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal")
  ) {
    return true;
  }
  const ipVersion = isIP(normalized);
  if (ipVersion !== 0) {
    return isBlockedIpAddress(normalized);
  }
  return false;
}

async function validateTargetUrl(
  parsedUrl: URL,
): Promise<{ ok: true } | { ok: false; status: 400 | 403 | 502; error: string }> {
  if (parsedUrl.protocol !== "https:") {
    return { ok: false, status: 400, error: "Only https:// URLs are permitted." };
  }
  if (parsedUrl.username || parsedUrl.password) {
    return { ok: false, status: 403, error: SSRF_BLOCKED_MSG };
  }
  if (parsedUrl.port && parsedUrl.port !== "443") {
    return { ok: false, status: 403, error: SSRF_BLOCKED_MSG };
  }

  const rawHost = parsedUrl.hostname.toLowerCase();
  const bareHost = rawHost.replace(/^\[|\]$/g, "");
  if (isBlockedHostname(rawHost)) {
    return { ok: false, status: 403, error: SSRF_BLOCKED_MSG };
  }

  // DNS rebinding guard: resolve non-literal hostnames and verify every returned IP is public.
  if (isIP(bareHost) === 0) {
    let addresses: { address: string }[];
    try {
      addresses = await lookup(bareHost, { all: true });
    } catch {
      return { ok: false, status: 502, error: "Unable to fetch external URL." };
    }
    if (addresses.length === 0) {
      return { ok: false, status: 502, error: "Unable to fetch external URL." };
    }
    for (const entry of addresses) {
      if (isBlockedIpAddress(entry.address)) {
        return { ok: false, status: 403, error: SSRF_BLOCKED_MSG };
      }
    }
  }

  return { ok: true };
}

async function readBodyCapped(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let totalBytes = 0;
  let result = "";

  try {
    while (totalBytes < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - totalBytes;
      const chunk = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      result += decoder.decode(chunk, { stream: true });
      totalBytes += chunk.byteLength;
      if (value.byteLength > remaining) break;
    }
    result += decoder.decode();
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Ignore cancel errors after cap or abort.
    }
  }

  return result;
}

function stripHtmlToPlainText(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, 15, 60_000);

  if (!rl.allowed) {
    return fail(429, "Rate limit exceeded. Try again shortly.", {
      "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
    });
  }

  const rawBody = await readJsonBody(request);
  const parsed = FetchUrlSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail(400, "Invalid URL request payload.");
  }

  let currentUrl: URL;
  try {
    currentUrl = new URL(parsed.data.url);
  } catch {
    return fail(400, "Malformed URL.");
  }

  // Enforce https:// protocol synchronously before any DNS lookup or network call.
  if (currentUrl.protocol !== "https:") {
    return fail(400, "Only https:// URLs are permitted.");
  }

  // Check static hostname/IP rules before DNS resolution.
  if (currentUrl.username || currentUrl.password || (currentUrl.port && currentUrl.port !== "443")) {
    return fail(403, SSRF_BLOCKED_MSG);
  }
  if (isBlockedHostname(currentUrl.hostname)) {
    return fail(403, SSRF_BLOCKED_MSG);
  }

  const initialValidation = await validateTargetUrl(currentUrl);
  if (!initialValidation.ok) {
    return fail(initialValidation.status, initialValidation.error);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let response: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      response = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        cache: "no-store",
        headers: {
          "User-Agent": "GuardRO-Policy-Inspector/1.0",
          Accept: "text/html,text/plain,application/json;q=0.9,*/*;q=0.1",
        },
      });

      if (!REDIRECT_STATUSES.has(response.status)) {
        break;
      }

      const location = response.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        return fail(502, "Redirect limit exceeded or invalid redirect.");
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        return fail(403, SSRF_BLOCKED_MSG);
      }

      if (nextUrl.protocol !== "https:") {
        return fail(403, SSRF_BLOCKED_MSG);
      }

      const hopValidation = await validateTargetUrl(nextUrl);
      if (!hopValidation.ok) {
        return fail(hopValidation.status === 400 ? 403 : hopValidation.status, hopValidation.error);
      }

      currentUrl = nextUrl;
    }

    if (!response) {
      return fail(502, "Unable to fetch external URL.");
    }

    const contentType = response.headers.get("content-type")?.split(";")[0]?.trim() || "application/octet-stream";
    const rawText = await readBodyCapped(response, MAX_RESPONSE_BYTES);
    const extractedText = stripHtmlToPlainText(rawText);

    return ok({
      url: currentUrl.toString(),
      status: response.status,
      contentType,
      extractedText,
      latencyMs: Date.now() - startedAt,
      guidanceNotice: GUIDANCE_NOTICE,
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    logServerError("fetch-url", timedOut ? "timeout after 6000ms" : err);
    if (timedOut) {
      return fail(504, "External URL request timed out.");
    }
    return fail(502, "Unable to fetch external URL.");
  } finally {
    clearTimeout(timer);
  }
}

