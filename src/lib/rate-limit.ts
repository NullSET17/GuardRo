/**
 * OWNER: Person A (server utility). Sliding-window in-memory IP rate limiter.
 *
 * - Each key stores only timestamps inside the active window.
 * - Expired entries are pruned on every call for that key, and a global sweep
 *   runs at most once per window (or when the map grows too large) so memory never leaks.
 * - No setInterval: safe for serverless (Vercel) cold/warm instances.
 *
 * NOTE: In-memory state is per-instance. Acceptable for hackathon scale; swap for
 * Upstash/Redis if horizontal scaling becomes a concern.
 */

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Milliseconds until the next request would be allowed (0 when allowed). */
  retryAfterMs: number;
}

const MAX_TRACKED_KEYS = 10_000;

const buckets = new Map<string, number[]>();
let lastSweepAt = 0;
let largestWindowMs = 60_000;

function sweepExpired(now: number): void {
  for (const [key, timestamps] of buckets) {
    const fresh = timestamps.filter((t) => now - t < largestWindowMs);
    if (fresh.length === 0) {
      buckets.delete(key);
    } else if (fresh.length !== timestamps.length) {
      buckets.set(key, fresh);
    }
  }
  lastSweepAt = now;
}

export function checkRateLimit(ip: string, limit = 15, windowMs = 60_000): RateLimitResult {
  const now = Date.now();
  const key = ip?.trim() || "unknown";
  const safeLimit = Math.max(1, Math.floor(limit));
  const safeWindow = Math.max(1_000, Math.floor(windowMs));
  largestWindowMs = Math.max(largestWindowMs, safeWindow);

  if (now - lastSweepAt > largestWindowMs || buckets.size > MAX_TRACKED_KEYS) {
    sweepExpired(now);
  }

  const recent = (buckets.get(key) ?? []).filter((t) => now - t < safeWindow);

  if (recent.length >= safeLimit) {
    buckets.set(key, recent);
    const oldest = recent[0] ?? now;
    return {
      allowed: false,
      limit: safeLimit,
      remaining: 0,
      retryAfterMs: Math.max(0, safeWindow - (now - oldest)),
    };
  }

  recent.push(now);
  buckets.set(key, recent);

  return {
    allowed: true,
    limit: safeLimit,
    remaining: safeLimit - recent.length,
    retryAfterMs: 0,
  };
}

/** Test-only helper (Person D). */
export function __resetRateLimitForTests(): void {
  buckets.clear();
  lastSweepAt = 0;
}

