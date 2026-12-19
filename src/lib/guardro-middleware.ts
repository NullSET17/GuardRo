import "server-only";

import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, readJsonBody } from "@/lib/server/security";
import { getSupabaseAdmin } from "@/lib/server/supabase";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * Reusable GuardRO governance primitives:
 *  - Per-user SHA-256 hash-chain ledger helpers (ARCHITECTURE.md v0.2.0 §6)
 *  - withGuardRO(purposeCode, handler) middleware wrapper (ARCHITECTURE.md §5.5)
 *  - Bulk-read anomaly detector (> 50 user rows threshold)
 */

export const GENESIS_HASH = "0".repeat(64);
export const BULK_READ_ANOMALY_THRESHOLD = 50;

export type PurposeCode = "marketing_sms" | "order_fulfillment" | "behavioral_analytics";
export type ConsentLogAction = "GRANTED" | "WITHDRAWN" | "BLOCKED_ACTION";
export type BreachAttackType = "BULK_USER_EXPORT" | "UNAUTHORIZED_FIELD_SCRAPE";

export interface ConsentHashLogEntry {
  id: string;
  userId: string;
  purposeCode: string;
  action: ConsentLogAction;
  previousHash: string;
  currentHash: string;
  createdAt: string;
  persisted: boolean;
}

export interface GuardROHandlerContext {
  request: Request;
  userId: string;
  body: Record<string, unknown>;
  ip: string;
}

export interface BulkReadAnomalyInput {
  attackType: BreachAttackType;
  targetUserId: string;
  simulatedRowCount: number;
  exposedFields: readonly string[];
}

export interface BulkReadAnomalyScope {
  anomalyDetected: boolean;
  ruleTriggered: string;
  thresholdRows: number;
  attackType: BreachAttackType;
  targetUserId: string;
  targetCustomerName: string;
  exposedUsersCount: number;
  exposedFields: string[];
  severity: "HIGH" | "CRITICAL";
  detectedAt: string;
}

const KNOWN_CUSTOMER_NAMES: Readonly<Record<string, string>> = {
  user_402: "Ananya Kulkarni",
  user_108: "Rohan Verma",
  user_315: "Meera Nair",
};

const guardROBodySchema = z.object({
  userId: z.string().trim().min(1).max(64),
});

/* ------------------------------ Hash Chain ------------------------------ */

/**
 * Computes the locked v0.2.0 SHA-256 chain link:
 *   sha256(`${userId}|${purposeCode}|${action}|${previousHash}|${timestamp}`)
 */
export function computeConsentLogHash(input: {
  userId: string;
  purposeCode: string;
  action: ConsentLogAction;
  previousHash: string;
  timestamp: string;
}): string {
  const material = `${input.userId}|${input.purposeCode}|${input.action}|${input.previousHash}|${input.timestamp}`;
  return createHash("sha256").update(material, "utf8").digest("hex");
}

/**
 * Appends an immutable event to `consent_hash_logs` for the given user.
 * When Supabase is unavailable (or an insert fails), returns an in-memory log entry
 * with `persisted: false` and logs server-side only so callers never crash.
 */
export async function appendConsentHashLog(
  db: SupabaseClient | null,
  input: { userId: string; purposeCode: string; action: ConsentLogAction },
): Promise<ConsentHashLogEntry> {
  const timestamp = new Date().toISOString();
  let previousHash = GENESIS_HASH;

  if (db) {
    try {
      const { data: latestRow } = await db
        .from("consent_hash_logs")
        .select("current_hash")
        .eq("user_id", input.userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestRow && typeof latestRow.current_hash === "string" && latestRow.current_hash.length === 64) {
        previousHash = latestRow.current_hash;
      }
    } catch (err) {
      logServerError("guardro-middleware:hash-read", err);
    }
  }

  const currentHash = computeConsentLogHash({
    userId: input.userId,
    purposeCode: input.purposeCode,
    action: input.action,
    previousHash,
    timestamp,
  });

  if (db) {
    try {
      const { data: inserted, error } = await db
        .from("consent_hash_logs")
        .insert({
          user_id: input.userId,
          purpose_code: input.purposeCode,
          action: input.action,
          previous_hash: previousHash,
          current_hash: currentHash,
          created_at: timestamp,
        })
        .select("id, created_at")
        .single();

      if (!error && inserted && typeof inserted.id === "string") {
        return {
          id: inserted.id,
          userId: input.userId,
          purposeCode: input.purposeCode,
          action: input.action,
          previousHash,
          currentHash,
          createdAt: typeof inserted.created_at === "string" ? inserted.created_at : timestamp,
          persisted: true,
        };
      }

      if (error) {
        logServerError("guardro-middleware:hash-insert", error);
      }
    } catch (err) {
      logServerError("guardro-middleware:hash-insert", err);
    }
  }

  return {
    id: randomUUID(),
    userId: input.userId,
    purposeCode: input.purposeCode,
    action: input.action,
    previousHash,
    currentHash,
    createdAt: timestamp,
    persisted: false,
  };
}

/* ------------------------- Enforcement Wrapper -------------------------- */

/**
 * Drop-in GuardRO purpose-consent enforcement wrapper (ARCHITECTURE.md §5.5).
 * Rate-limits by safe IP, validates `userId`, verifies live consent and erasure state,
 * logs `BLOCKED_ACTION` to the SHA-256 chain and returns HTTP 403 when consent is withdrawn
 * or the customer is anonymized.
 */
export function withGuardRO(
  purposeCode: PurposeCode,
  handler: (context: GuardROHandlerContext) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    const ip = getClientIp(request);
    const rl = checkRateLimit(ip, 15, 60_000);
    if (!rl.allowed) {
      return fail(429, "Rate limit exceeded. Try again shortly.", {
        "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
      });
    }

    const rawBody = await readJsonBody(request);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return fail(400, "Invalid request.");
    }

    const parsed = guardROBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return fail(400, "Invalid request.");
    }

    const { userId } = parsed.data;
    const db = getSupabaseAdmin();

    try {
      let granted = !(userId === "user_402" && purposeCode === "marketing_sms");
      let isErased = false;

      if (db) {
        const [{ data: userRow, error: userErr }, { data: consentRow, error: consentErr }] = await Promise.all([
          db.from("users").select("erased_at").eq("id", userId).maybeSingle(),
          db
            .from("consents")
            .select("granted")
            .eq("user_id", userId)
            .eq("purpose_code", purposeCode)
            .maybeSingle(),
        ]);

        if (userErr) logServerError("guardro-middleware:user-check", userErr);
        if (consentErr) logServerError("guardro-middleware:consent-check", consentErr);

        if (userRow && userRow.erased_at !== null) {
          isErased = true;
        }
        if (consentRow && typeof consentRow.granted === "boolean") {
          granted = consentRow.granted;
        }
      }

      if (isErased || !granted) {
        const logEntry = await appendConsentHashLog(db, {
          userId,
          purposeCode,
          action: "BLOCKED_ACTION",
        });

        return fail(
          403,
          `Blocked by GuardRO Middleware: user withdrew ${purposeCode} consent`,
          {},
          { blocked: true, logEntry },
        );
      }

      return await handler({
        request,
        userId,
        body: rawBody as Record<string, unknown>,
        ip,
      });
    } catch (err) {
      logServerError("guardro-middleware:wrapper", err);
      return fail(500, "Internal error.");
    }
  };
}

/* ------------------------ Bulk-Read Anomaly Scope ----------------------- */

/**
 * Evaluates a bulk-read event against GuardRO's > 50 user rows threshold and scopes
 * the blast radius across ShopBharat's customer dataset.
 */
export function detectBulkReadAnomaly(input: BulkReadAnomalyInput): BulkReadAnomalyScope {
  const uniqueFields: string[] = [];
  const seen = new Set<string>();
  for (const field of input.exposedFields) {
    const clean = field.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      uniqueFields.push(clean);
    }
  }

  const anomalyDetected = input.simulatedRowCount > BULK_READ_ANOMALY_THRESHOLD;
  const targetCustomerName = KNOWN_CUSTOMER_NAMES[input.targetUserId] ?? "ShopBharat Customer";

  return {
    anomalyDetected,
    ruleTriggered: `Bulk Read > ${BULK_READ_ANOMALY_THRESHOLD} user rows`,
    thresholdRows: BULK_READ_ANOMALY_THRESHOLD,
    attackType: input.attackType,
    targetUserId: input.targetUserId,
    targetCustomerName,
    exposedUsersCount: input.simulatedRowCount,
    exposedFields: uniqueFields.length > 0 ? uniqueFields : ["email", "phone", "address"],
    severity: anomalyDetected ? "CRITICAL" : "HIGH",
    detectedAt: new Date().toISOString(),
  };
}
