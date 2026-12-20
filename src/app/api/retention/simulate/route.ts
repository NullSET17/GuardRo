import { z } from "zod";
import { executeTwoLayerErasure, GUIDANCE_ONLY_NOTICE } from "@/lib/guardro-middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok, readJsonBody } from "@/lib/server/security";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/retention/simulate
 * Simulates DPDP 365-day retention expiry with advance warning notice and executes
 * scheduled FK-safe 2-layer erasure (`triggerReason: "RETENTION_EXPIRY"`).
 */

const RetentionSimulateSchema = z
  .object({
    userId: z.string().trim().min(1).max(64),
  })
  .strict();

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, 15, 60_000);
  if (!rl.allowed) {
    return fail(429, "Rate limit exceeded. Try again shortly.", {
      "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
    });
  }

  const parsed = RetentionSimulateSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return fail(400, "Invalid retention simulation payload.");
  }

  try {
    const { userId } = parsed.data;
    const result = await executeTwoLayerErasure(userId, "RETENTION_EXPIRY");
    if (!result.ok) {
      return fail(result.status, result.error);
    }

    const advanceNotice = `Advance Retention Notice (365-Day Policy): Account ${userId} has reached its 1-year retention threshold. Personal data in Layer 1 (users) and Layer 2 (user-artifacts & activity_cache) is scheduled for anonymization and purge while ${result.retainedOrdersCount} non-personal order record(s) remain preserved. ${GUIDANCE_ONLY_NOTICE}`;

    return ok({
      advanceNotice,
      certificate: result.certificate,
      retainedOrdersCount: result.retainedOrdersCount,
    });
  } catch (err) {
    logServerError("retention-simulate", err);
    return fail(500, "Internal error.");
  }
}

