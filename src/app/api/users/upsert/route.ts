import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getDemoStore } from "@/lib/guardro-middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok, readJsonBody } from "@/lib/server/security";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/users/upsert
 * Saves a demo preset or custom login customer (Name, Phone, Email) into Supabase
 * `users` and ensures default point-by-point `consents` rows exist.
 * Falls back cleanly to the in-memory demo store when Supabase env vars are unconfigured.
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

  const { fullName, phone, email } = parsed.data;
  const userId = parsed.data.userId || `user_${String(Math.floor(500 + Math.random() * 9000))}`;
  const nowIso = new Date().toISOString();
  const retentionExpiresAt = new Date(Date.now() + 180 * 86_400_000).toISOString();

  try {
    const db = getSupabaseAdmin();
    let persisted = false;

    if (db) {
      const { error: userErr } = await db.from("users").upsert(
        {
          id: userId,
          full_name: fullName,
          email,
          phone,
          address: "Bengaluru, KA 560038",
          retention_expires_at: retentionExpiresAt,
          erased_at: null,
        },
        { onConflict: "id" },
      );

      if (userErr) {
        logServerError("users-upsert:user", userErr);
      } else {
        const consentRows = DEFAULT_CONSENT_TEMPLATES.map((tpl) => ({
          user_id: userId,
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
          persisted = true;
        }
      }
    }

    // Keep fallback in-memory demo store in sync as well.
    const store = getDemoStore();
    const existing = store.users.get(userId);
    store.users.set(userId, {
      id: userId,
      fullName,
      email,
      phone,
      address: existing?.address ?? "Bengaluru, KA 560038",
      retentionExpiresAt: existing?.retentionExpiresAt ?? retentionExpiresAt,
      erasedAt: null,
      createdAt: existing?.createdAt ?? nowIso,
    });

    for (const tpl of DEFAULT_CONSENT_TEMPLATES) {
      const hasConsent = store.consents.some(
        (c) => c.userId === userId && c.purposeCode === tpl.purpose_code,
      );
      if (!hasConsent) {
        store.consents.push({
          id: randomUUID(),
          userId,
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

    return ok({
      user: { id: userId, fullName, phone, email },
      persisted,
    });
  } catch (err) {
    logServerError("users-upsert", err);
    return fail(500, "Internal error.");
  }
}

