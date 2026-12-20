import { randomUUID } from "node:crypto";
import { z } from "zod";
import { appendConsentHashLog, getDemoStore } from "@/lib/guardro-middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok, readJsonBody } from "@/lib/server/security";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/users/upsert
 * Dynamically supports any N users who log in:
 * - Looks up `users` by `email` (case-insensitive).
 * - Returning user: keeps existing `userId`, updates `full_name` / `phone` so orders & consent history stay intact.
 * - Brand-new email: generates `user_${Date.now().toString(36)}`, inserts into `users` with 365-day retention,
 *   seeds default point-by-point `consents`, and appends a genesis SHA-256 entry to `consent_hash_logs`.
 */

const UpsertUserSchema = z
  .object({
    userId: z.string().trim().min(1).max(64).optional(),
    fullName: z.string().trim().min(1).max(120),
    phone: z.string().trim().min(5).max(32),
    email: z.string().trim().email().max(254),
  })
  .strict();

const DEFAULT_CONSENT_TEMPLATES = [
  {
    field_key: "phone",
    purpose_code: "marketing_sms",
    plain_title: "Promotional SMS",
    plain_description:
      "We use your phone number only to send promotional offers. Turning this off never blocks orders.",
    hindi_summary:
      "हम आपका फ़ोन नंबर केवल प्रचार ऑफ़र भेजने के लिए उपयोग करते हैं। इसे बंद करने पर ऑर्डर प्रभावित नहीं होंगे।",
  },
  {
    field_key: "email, address",
    purpose_code: "order_fulfillment",
    plain_title: "Order Delivery & Invoices",
    plain_description: "We use your email and address only to deliver your orders and send invoices.",
    hindi_summary: "हम आपका ईमेल और पता केवल आपके ऑर्डर पहुँचाने और चालान भेजने के लिए उपयोग करते हैं।",
  },
  {
    field_key: "analytics_events",
    purpose_code: "behavioral_analytics",
    plain_title: "Click Analytics",
    plain_description:
      "We record which store actions you click to improve NammaCart. No ads, no data selling.",
    hindi_summary:
      "स्टोर अनुभव बेहतर बनाने के लिए हम आपके क्लिक रिकॉर्ड करते हैं। कोई विज्ञापन नहीं, कोई डेटा बिक्री नहीं।",
  },
] as const;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, 15, 60_000);
  if (!rl.allowed) {
    return fail(429, "Rate limit exceeded. Try again shortly.", {
      "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
    });
  }

  const parsed = UpsertUserSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return fail(400, "Invalid user profile payload.");
  }

  const { fullName, phone } = parsed.data;
  const email = parsed.data.email.trim().toLowerCase();
  const nowIso = new Date().toISOString();
  const retentionExpiresAt = new Date(Date.now() + 365 * 86_400_000).toISOString();

  try {
    const db = getSupabaseAdmin();
    let resolvedUserId = parsed.data.userId || `user_${Date.now().toString(36)}`;
    let isReturning = false;
    let persisted = false;

    if (db) {
      // 1. Check Supabase `users` by email first so returning users keep full history & orders.
      const { data: existingByEmail, error: lookupErr } = await db
        .from("users")
        .select("id")
        .ilike("email", email)
        .limit(1)
        .maybeSingle();

      if (lookupErr) {
        logServerError("users-upsert:lookup", lookupErr);
      }

      if (existingByEmail && typeof existingByEmail.id === "string") {
        resolvedUserId = existingByEmail.id;
        isReturning = true;
        const { error: updateErr } = await db
          .from("users")
          .update({ full_name: fullName, phone, erased_at: null })
          .eq("id", resolvedUserId);

        if (updateErr) {
          logServerError("users-upsert:update", updateErr);
        } else {
          persisted = true;
        }
      } else {
        // Brand-new email (or preset ID): insert/upsert user with 365-day retention.
        const { error: insertErr } = await db.from("users").upsert(
          {
            id: resolvedUserId,
            full_name: fullName,
            email,
            phone,
            address: "Bengaluru, KA 560038",
            retention_expires_at: retentionExpiresAt,
            erased_at: null,
          },
          { onConflict: "id" },
        );

        if (insertErr) {
          logServerError("users-upsert:insert", insertErr);
        } else {
          const consentRows = DEFAULT_CONSENT_TEMPLATES.map((tpl) => ({
            user_id: resolvedUserId,
            field_key: tpl.field_key,
            purpose_code: tpl.purpose_code,
            plain_title: tpl.plain_title,
            plain_description: tpl.plain_description,
            hindi_summary: tpl.hindi_summary,
            granted: false,
            updated_at: nowIso,
          }));

          const { error: consentErr } = await db
            .from("consents")
            .upsert(consentRows, { onConflict: "user_id,purpose_code", ignoreDuplicates: true });

          if (consentErr) {
            logServerError("users-upsert:consents", consentErr);
          } else {
            // Append genesis SHA-256 hash log entry if user has no ledger entries yet.
            const { count: existingLogs } = await db
              .from("consent_hash_logs")
              .select("id", { count: "exact", head: true })
              .eq("user_id", resolvedUserId);

            if ((existingLogs ?? 0) === 0) {
              await appendConsentHashLog(db, {
                userId: resolvedUserId,
                purposeCode: "marketing_sms",
                action: "WITHDRAWN",
              });
            }
            persisted = true;
          }
        }
      }
    } else {
      // Offline / unconfigured Supabase fallback: mirror exact email lookup + dynamic creation.
      const store = getDemoStore();
      const matched = Array.from(store.users.values()).find(
        (u) => u.email?.toLowerCase() === email,
      );
      if (matched) {
        resolvedUserId = matched.id;
        isReturning = true;
      }
    }

    // Keep in-memory fallback store synchronized for local/offline paths.
    const store = getDemoStore();
    const existingDemo = store.users.get(resolvedUserId);
    store.users.set(resolvedUserId, {
      id: resolvedUserId,
      fullName,
      email,
      phone,
      address: existingDemo?.address ?? "Bengaluru, KA 560038",
      retentionExpiresAt: existingDemo?.retentionExpiresAt ?? retentionExpiresAt,
      erasedAt: null,
      createdAt: existingDemo?.createdAt ?? nowIso,
    });

    for (const tpl of DEFAULT_CONSENT_TEMPLATES) {
      const hasConsent = store.consents.some(
        (c) => c.userId === resolvedUserId && c.purposeCode === tpl.purpose_code,
      );
      if (!hasConsent) {
        store.consents.push({
          id: randomUUID(),
          userId: resolvedUserId,
          fieldKey: tpl.field_key,
          purposeCode: tpl.purpose_code,
          plainTitle: tpl.plain_title,
          plainDescription: tpl.plain_description,
          hindiSummary: tpl.hindi_summary,
          granted: false,
          updatedAt: nowIso,
        });
      }
    }

    if (!db && !store.hashLogs.some((l) => l.userId === resolvedUserId)) {
      await appendConsentHashLog(null, {
        userId: resolvedUserId,
        purposeCode: "marketing_sms",
        action: "WITHDRAWN",
      });
    }

    return ok({
      user: { id: resolvedUserId, fullName, phone, email },
      isReturning,
      persisted,
    });
  } catch (err) {
    logServerError("users-upsert", err);
    return fail(500, "Internal error.");
  }
}
