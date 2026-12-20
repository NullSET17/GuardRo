import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  appendConsentHashLog,
  GENESIS_HASH,
  getDemoStore,
  GUIDANCE_ONLY_NOTICE,
  SCOPE_LIMITATION_NOTICE,
} from "@/lib/guardro-middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendGmailNotification } from "@/lib/server/email";
import { fail, getClientIp, logServerError, ok, readJsonBody } from "@/lib/server/security";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/actions/third-party-share
 * Demonstrates external third-party data sharing + real-time user breach notification:
 *  1. Sends the shared customer data payload to ONE fixed third-party inbox
 *     (`THIRD_PARTY_DEMO_EMAIL` env var, defaulting to `ramogh38@gmail.com`).
 *  2. Simultaneously notifies the logged-in user's Gmail naming the exact fields exposed
 *     and disclosing third-party erasure scope limitations.
 */

const DEFAULT_THIRD_PARTY_EMAIL = "ramogh38@gmail.com";

const ThirdPartyShareSchema = z
  .object({
    userId: z.string().trim().min(1).max(64).default("user_402"),
    customerName: z.string().trim().min(1).max(120).optional(),
    customerEmail: z.string().trim().email().optional().or(z.literal("")),
    customerPhone: z.string().trim().min(1).max(32).optional(),
    partnerName: z.string().trim().min(1).max(120).default("AdPulse External Partner"),
    sharedFields: z
      .array(z.string().trim().min(1).max(64))
      .min(1)
      .max(10)
      .default(["full_name", "email", "phone", "address"]),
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

  const parsed = ThirdPartyShareSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return fail(400, "Invalid third-party share payload.");
  }

  const { userId, partnerName, sharedFields } = parsed.data;
  const timestamp = new Date().toISOString();
  const transferId = `TP-XFER-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const thirdPartyEmail = process.env.THIRD_PARTY_DEMO_EMAIL?.trim() || DEFAULT_THIRD_PARTY_EMAIL;

  try {
    const db = getSupabaseAdmin();
    let customerName = parsed.data.customerName ?? "Ananya Kulkarni";
    let userEmail = parsed.data.customerEmail?.trim() || "";
    let customerPhone = parsed.data.customerPhone ?? "+91 99999 12402";
    let auditLogRef = GENESIS_HASH;

    if (db) {
      const [{ data: userRow }, { data: latestLog }] = await Promise.all([
        db.from("users").select("full_name, email, phone, erased_at").eq("id", userId).maybeSingle(),
        db
          .from("consent_hash_logs")
          .select("current_hash")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      if (userRow && userRow.erased_at !== null) {
        const logEntry = await appendConsentHashLog(db, {
          userId,
          purposeCode: "behavioral_analytics",
          action: "BLOCKED_ACTION",
        });
        return fail(
          403,
          "Blocked by GuardRO: Customer personal data has already been erased — nothing to share.",
          {},
          { blocked: true, logEntry },
        );
      }

      if (userRow && userRow.erased_at === null) {
        if (!parsed.data.customerName && typeof userRow.full_name === "string") {
          customerName = userRow.full_name;
        }
        if (!userEmail && typeof userRow.email === "string") {
          userEmail = userRow.email.trim();
        }
        if (!parsed.data.customerPhone && typeof userRow.phone === "string") {
          customerPhone = userRow.phone;
        }
      }
      if (latestLog && typeof latestLog.current_hash === "string") {
        auditLogRef = latestLog.current_hash;
      }
    } else {
      const store = getDemoStore();
      const demoUser = store.users.get(userId);
      if (demoUser?.erasedAt) {
        const logEntry = await appendConsentHashLog(null, {
          userId,
          purposeCode: "behavioral_analytics",
          action: "BLOCKED_ACTION",
        });
        return fail(
          403,
          "Blocked by GuardRO: Customer personal data has already been erased — nothing to share.",
          {},
          { blocked: true, logEntry },
        );
      }
      if (demoUser && !demoUser.erasedAt) {
        if (!parsed.data.customerName && demoUser.fullName) customerName = demoUser.fullName;
        if (!userEmail && demoUser.email) userEmail = demoUser.email;
        if (!parsed.data.customerPhone && demoUser.phone) customerPhone = demoUser.phone;
      }
      const latestLog = store.hashLogs.filter((l) => l.userId === userId).at(-1);
      if (latestLog?.currentHash) auditLogRef = latestLog.currentHash;
    }

    if (!userEmail) {
      userEmail = process.env.GMAIL_USER?.trim() || "vinayss8147@gmail.com";
    }

    const fieldsList = sharedFields.join(", ");

    // Email 1: Fixed third-party partner inbox receives the transferred customer data payload
    const partnerSubject = `[Third-Party Transfer ${transferId}] NammaCart shared ${userId} data`;
    const partnerBody = [
      `Simulated External Third-Party Data Transfer (${partnerName})`,
      ``,
      `Transfer ID: ${transferId}`,
      `Source Host: NammaCart`,
      `Customer Account: ${customerName} (${userId})`,
      `Shared Fields: ${fieldsList}`,
      `Customer Email: ${userEmail}`,
      `Customer Phone: ${customerPhone}`,
      `Timestamp (UTC): ${timestamp}`,
      ``,
      `Note: Once transferred outside NammaCart's database, local erasure cannot remotely delete this external copy.`,
      GUIDANCE_ONLY_NOTICE,
    ].join("\n");

    // Email 2: Affected user receives immediate breach/exposure notification naming exact fields
    const userSubject = `GuardRO Breach & Third-Party Share Alert (${transferId}): Your ${fieldsList} were shared`;
    const userBody = [
      `GuardRO Real-Time Data Exposure Notification`,
      ``,
      `Hello ${customerName},`,
      `GuardRO detected that your personal data from NammaCart was transferred to an external third party (${partnerName} — ${thirdPartyEmail}).`,
      ``,
      `Exposed / Breached Data Fields: ${fieldsList}`,
      `Transfer Reference: ${transferId}`,
      `Timestamp (UTC): ${timestamp}`,
      `SHA-256 Audit Reference: ${auditLogRef}`,
      ``,
      `Recommended action: Review your permissions or trigger "Erase My Data" inside NammaCart Privacy Settings immediately.`,
      ``,
      SCOPE_LIMITATION_NOTICE,
      GUIDANCE_ONLY_NOTICE,
    ].join("\n");

    const [partnerMail, userMail] = await Promise.all([
      sendGmailNotification({
        to: thirdPartyEmail,
        subject: partnerSubject,
        text: partnerBody,
      }),
      sendGmailNotification({
        to: userEmail,
        subject: userSubject,
        text: userBody,
      }),
    ]);

    const receiptPayload = {
      transferId,
      partnerName,
      thirdPartyEmail,
      userNotifiedEmail: userEmail,
      sharedFields,
      partnerEmailSent: partnerMail.sent,
      userEmailSent: userMail.sent,
      auditLogRef,
      timestamp,
      scopeLimitationNotice: SCOPE_LIMITATION_NOTICE,
      guidanceNotice: GUIDANCE_ONLY_NOTICE,
    };

    if (db) {
      try {
        await db.from("activity_cache").insert({
          user_id: userId,
          event_type: "THIRD_PARTY_DATA_SHARED",
          payload: receiptPayload,
        });
      } catch (err) {
        logServerError("third-party-share:cache", err);
      }
    } else {
      getDemoStore().activityCache.push({
        id: randomUUID(),
        userId,
        eventType: "THIRD_PARTY_DATA_SHARED",
        payload: receiptPayload,
        createdAt: timestamp,
      });
    }

    return ok(receiptPayload);
  } catch (err) {
    logServerError("third-party-share", err);
    return fail(500, "Internal error.");
  }
}
