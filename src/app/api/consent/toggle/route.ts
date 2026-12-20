import { z } from "zod";
import {
  appendConsentHashLog,
  getDemoStore,
  type GovernanceConsentRecord,
} from "@/lib/guardro-middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok, readJsonBody } from "@/lib/server/security";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/consent/toggle
 * Updates purpose consent in `consents` and appends an immutable SHA-256 chain
 * entry (`GRANTED` / `WITHDRAWN`) to `consent_hash_logs`.
 */

const ConsentToggleSchema = z
  .object({
    userId: z.string().trim().min(1).max(64),
    purposeCode: z.string().trim().min(1).max(64),
    granted: z.boolean(),
  })
  .strict();

const PURPOSE_DEFAULTS: Readonly<
  Record<string, { fieldKey: string; plainTitle: string; plainDescription: string; hindiSummary: string }>
> = {
  marketing_sms: {
    fieldKey: "phone",
    plainTitle: "Promotional SMS",
    plainDescription:
      "We use your phone number only to send promotional offers. Turning this off never blocks orders.",
    hindiSummary:
      "हम आपका फ़ोन नंबर केवल प्रचार ऑफ़र भेजने के लिए उपयोग करते हैं। इसे बंद करने पर ऑर्डर प्रभावित नहीं होंगे।",
  },
  order_fulfillment: {
    fieldKey: "email, address",
    plainTitle: "Order Delivery & Invoices",
    plainDescription: "We use your email and address only to deliver your orders and send invoices.",
    hindiSummary: "हम आपका ईमेल और पता केवल आपके ऑर्डर पहुँचाने और चालान भेजने के लिए उपयोग करते हैं।",
  },
  behavioral_analytics: {
    fieldKey: "analytics_events",
    plainTitle: "Click Analytics",
    plainDescription:
      "We record which store actions you click to improve NammaCart. No ads, no data selling.",
    hindiSummary:
      "स्टोर अनुभव बेहतर बनाने के लिए हम आपके क्लिक रिकॉर्ड करते हैं। कोई विज्ञापन नहीं, कोई डेटा बिक्री नहीं।",
  },
};

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, 15, 60_000);
  if (!rl.allowed) {
    return fail(429, "Rate limit exceeded. Try again shortly.", {
      "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
    });
  }

  const parsed = ConsentToggleSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return fail(400, "Invalid consent toggle payload.");
  }

  const { userId, purposeCode, granted } = parsed.data;
  const action = granted ? "GRANTED" : "WITHDRAWN";
  const nowIso = new Date().toISOString();

  try {
    const db = getSupabaseAdmin();

    if (db) {
      const { data: userRow, error: userErr } = await db
        .from("users")
        .select("id, erased_at")
        .eq("id", userId)
        .maybeSingle();

      if (userErr) {
        logServerError("consent-toggle:user-read", userErr);
        return fail(500, "Internal error.");
      }
      if (!userRow) return fail(404, "Customer not found.");
      if (userRow.erased_at !== null) return fail(409, "Customer data already erased.");

      const defaults = PURPOSE_DEFAULTS[purposeCode] ?? {
        fieldKey: "personal_data",
        plainTitle: purposeCode,
        plainDescription: `Data permission for ${purposeCode}.`,
        hindiSummary: `${purposeCode} के लिए डेटा अनुमति।`,
      };

      const { data: updatedRow, error: updateErr } = await db
        .from("consents")
        .upsert(
          {
            user_id: userId,
            purpose_code: purposeCode,
            field_key: defaults.fieldKey,
            plain_title: defaults.plainTitle,
            plain_description: defaults.plainDescription,
            hindi_summary: defaults.hindiSummary,
            granted,
            updated_at: nowIso,
          },
          { onConflict: "user_id,purpose_code" },
        )
        .select("*")
        .single();

      if (updateErr || !updatedRow) {
        logServerError("consent-toggle:upsert", updateErr ?? "empty row");
        return fail(500, "Internal error.");
      }

      const logEntry = await appendConsentHashLog(db, { userId, purposeCode, action });

      const purpose: GovernanceConsentRecord = {
        id: String(updatedRow.id),
        userId: String(updatedRow.user_id),
        fieldKey: String(updatedRow.field_key),
        purposeCode: String(updatedRow.purpose_code),
        plainTitle: String(updatedRow.plain_title),
        plainDescription: String(updatedRow.plain_description),
        hindiSummary: String(updatedRow.hindi_summary),
        granted: Boolean(updatedRow.granted),
        updatedAt: String(updatedRow.updated_at),
      };

      return ok({ purpose, logEntry });
    }

    // Offline / unconfigured Supabase fallback demo store
    const store = getDemoStore();
    const user = store.users.get(userId);
    if (!user) return fail(404, "Customer not found.");
    if (user.erasedAt) return fail(409, "Customer data already erased.");

    const purpose = store.consents.find((c) => c.userId === userId && c.purposeCode === purposeCode);
    if (!purpose) return fail(404, "Consent purpose not found.");

    purpose.granted = granted;
    purpose.updatedAt = nowIso;

    const logEntry = await appendConsentHashLog(null, { userId, purposeCode, action });
    return ok({ purpose, logEntry });
  } catch (err) {
    logServerError("consent-toggle", err);
    return fail(500, "Internal error.");
  }
}

