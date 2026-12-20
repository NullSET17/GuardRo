import { z } from "zod";
import { executeTwoLayerErasure } from "@/lib/guardro-middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok, readJsonBody } from "@/lib/server/security";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/erasure/execute
 * Executes FK-safe 2-layer erasure (anonymizes PII to ANONYMIZED_<id>, purges Layer 2
 * Storage & activity_cache, preserves orders intact, and issues signed ErasureCertificate).
 */

const ErasureExecuteSchema = z
  .object({
    userId: z.string().trim().min(1).max(64),
    triggerReason: z.enum(["USER_REQUEST", "RETENTION_EXPIRY"]).default("USER_REQUEST"),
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

  const parsed = ErasureExecuteSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return fail(400, "Invalid erasure request payload.");
  }

  try {
    const result = await executeTwoLayerErasure(parsed.data.userId, parsed.data.triggerReason);
    if (!result.ok) {
      return fail(result.status, result.error);
    }
    return ok({
      certificate: result.certificate,
      retainedOrdersCount: result.retainedOrdersCount,
    });
  } catch (err) {
    logServerError("erasure-execute", err);
    return fail(500, "Internal error.");
  }
}

