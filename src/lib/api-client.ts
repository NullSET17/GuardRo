import type { ApiResponse } from "@/types/api";

/**
 * OWNER: Person B. Typed fetch wrapper. NEVER throws — always resolves to ApiResponse<T>.
 * - Client-side timeout via AbortController (default 10s, server AI cap is 9s).
 * - Accepts an external AbortSignal so hooks can cancel duplicate/in-flight requests.
 * - Detects offline / network drops so the UI can switch to Stage Demo Fallback (mock-data.ts).
 */

export const OFFLINE_ERROR = "You appear to be offline. Showing demo data.";
export const NETWORK_ERROR = "Network error. Showing demo data.";
export const TIMEOUT_ERROR = "Request timed out. Please retry.";
export const ABORTED_ERROR = "Request cancelled.";

export interface ApiRequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function apiRequest<T>(path: `/api/${string}`, options: ApiRequestOptions = {}): Promise<ApiResponse<T>> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { success: false, error: OFFLINE_ERROR };
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? 10_000);
  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onExternalAbort, { once: true });

  try {
    const res = await fetch(path, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      cache: "no-store",
    });

    let payload: ApiResponse<T> | null = null;
    try {
      payload = (await res.json()) as ApiResponse<T>;
    } catch {
      payload = null;
    }

    if (!payload || typeof payload.success !== "boolean") {
      return { success: false, error: `Unexpected response (HTTP ${res.status}).` };
    }
    return payload;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return { success: false, error: timedOut ? TIMEOUT_ERROR : ABORTED_ERROR };
    }
    return { success: false, error: NETWORK_ERROR };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onExternalAbort);
  }
}

/** Generates an idempotency key for mutating requests (reuse the SAME key on retries). */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
