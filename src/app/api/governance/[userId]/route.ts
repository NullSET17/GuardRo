import { z } from "zod";
import {
  getDemoStore,
  GUIDANCE_ONLY_NOTICE,
  maskEmail,
  maskPhone,
  verifyConsentHashChain,
  type ConsentHashLogEntry,
  type ConsentLogAction,
  type GovernanceCertificateRecord,
  type GovernanceConsentRecord,
  type GovernanceIncidentRecord,
  type GovernanceOrderRecord,
  type GovernanceUserRecord,
  type Layer2Status,
} from "@/lib/guardro-middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok } from "@/lib/server/security";
import { getSupabaseAdmin, STORAGE_BUCKET } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * GET /api/governance/[userId]
 * Returns the full GovernanceSnapshot for the requested customer (masked PII).
 */

const UserIdParamSchema = z.string().trim().regex(/^user_[a-zA-Z0-9_-]+$/).max(64);

export async function GET(request: Request, context: { params: Promise<{ userId: string }> }) {
  const startedAt = Date.now();
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, 30, 60_000);
  if (!rl.allowed) {
    return fail(429, "Rate limit exceeded. Try again shortly.", {
      "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
    });
  }

  const params = await context.params;
  const parsed = UserIdParamSchema.safeParse(params?.userId ?? "");
  if (!parsed.success) {
    return fail(400, "Invalid userId parameter.");
  }
  const userId = parsed.data;

  try {
    const db = getSupabaseAdmin();

    if (db) {
      const [
        { data: userRow, error: userErr },
        { data: consentRows },
        { data: logRows },
        { data: orderRows },
        { data: certRows },
        { data: incidentRows },
        { count: cacheRowsCount },
        { data: storageList },
        { data: latestUsageRow },
      ] = await Promise.all([
        db.from("users").select("*").eq("id", userId).maybeSingle(),
        db.from("consents").select("*").eq("user_id", userId).order("purpose_code", { ascending: true }),
        db
          .from("consent_hash_logs")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: true })
          .limit(100),
        db.from("orders").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
        db
          .from("erasure_certificates")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        db.from("breach_incidents").select("*").order("created_at", { ascending: false }).limit(20),
        db.from("activity_cache").select("id", { count: "exact", head: true }).eq("user_id", userId),
        db.storage.from(STORAGE_BUCKET).list(userId, { limit: 100 }),
        db
          .from("activity_cache")
          .select("payload")
          .eq("user_id", userId)
          .eq("event_type", "DATA_USAGE_NOTIFIED")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      if (userErr) {
        logServerError("governance:user-read", userErr);
        return fail(500, "Internal error.");
      }
      if (!userRow) {
        return fail(404, "Customer not found.");
      }

      const user: GovernanceUserRecord = {
        id: String(userRow.id),
        fullName: userRow.full_name ? String(userRow.full_name) : null,
        email: maskEmail(userRow.email ? String(userRow.email) : null),
        phone: maskPhone(userRow.phone ? String(userRow.phone) : null),
        address: userRow.address ? String(userRow.address) : null,
        retentionExpiresAt: String(userRow.retention_expires_at),
        erasedAt: userRow.erased_at ? String(userRow.erased_at) : null,
        createdAt: String(userRow.created_at),
      };

      const purposes: GovernanceConsentRecord[] = (consentRows ?? []).map((c) => ({
        id: String(c.id),
        userId: String(c.user_id),
        fieldKey: String(c.field_key),
        purposeCode: String(c.purpose_code),
        plainTitle: String(c.plain_title),
        plainDescription: String(c.plain_description),
        hindiSummary: String(c.hindi_summary),
        granted: Boolean(c.granted),
        updatedAt: String(c.updated_at),
      }));

      const hashLogs: ConsentHashLogEntry[] = (logRows ?? []).map((l) => ({
        id: String(l.id),
        userId: String(l.user_id),
        purposeCode: String(l.purpose_code),
        action: String(l.action) as ConsentLogAction,
        previousHash: String(l.previous_hash),
        currentHash: String(l.current_hash),
        createdAt: String(l.created_at),
        persisted: true,
      }));

      const orders: GovernanceOrderRecord[] = (orderRows ?? []).map((o) => ({
        id: String(o.id),
        orderCode: String(o.order_code),
        userId: String(o.user_id),
        productTitle: String(o.product_title),
        amountInr: Number(o.amount_inr),
        createdAt: String(o.created_at),
      }));

      const certificates: GovernanceCertificateRecord[] = (certRows ?? []).map((cert) => ({
        id: String(cert.id),
        certificateCode: String(cert.certificate_code),
        userId: String(cert.user_id),
        triggerReason: String(cert.trigger_reason),
        layersCleared: cert.layers_cleared as GovernanceCertificateRecord["layersCleared"],
        retainedOrdersCount: Number(cert.retained_orders_count),
        signatureHash: String(cert.signature_hash),
        scopeLimitationNotice: String(cert.scope_limitation_notice),
        guidanceNotice: GUIDANCE_ONLY_NOTICE,
        persisted: true,
        createdAt: String(cert.created_at),
      }));

      const incidents: GovernanceIncidentRecord[] = (incidentRows ?? []).map((inc) => ({
        id: String(inc.id),
        incidentCode: String(inc.incident_code),
        severity: inc.severity === "HIGH" ? "HIGH" : "CRITICAL",
        anomalyType: String(inc.anomaly_type),
        exposedUsersCount: Number(inc.exposed_users_count),
        exposedFields: Array.isArray(inc.exposed_fields) ? inc.exposed_fields.map(String) : [],
        userPlainAlert: String(inc.user_plain_alert),
        regulatorReportDraft: String(inc.regulator_report_draft),
        createdAt: String(inc.created_at),
      }));

      const layer2Status: Layer2Status = {
        storageFilesCount: storageList?.length ?? 0,
        cacheRowsCount: cacheRowsCount ?? 0,
      };

      return ok({
        user,
        purposes,
        hashLogs,
        chainVerified: verifyConsentHashChain(hashLogs),
        orders,
        layer2Status,
        certificates,
        incidents,
        lastDataUsageReceipt: latestUsageRow?.payload ?? null,
        latencyMs: Date.now() - startedAt,
      });
    }

    // Offline / unconfigured Supabase fallback demo store
    const store = getDemoStore();
    const rawUser = store.users.get(userId);
    if (!rawUser) {
      return fail(404, "Customer not found.");
    }

    const user: GovernanceUserRecord = {
      ...rawUser,
      email: maskEmail(rawUser.email),
      phone: maskPhone(rawUser.phone),
    };
    const purposes = store.consents.filter((c) => c.userId === userId);
    const hashLogs = store.hashLogs.filter((l) => l.userId === userId);
    const orders = store.orders.filter((o) => o.userId === userId);
    const certificates = store.certificates.filter((c) => c.userId === userId);
    const layer2Status: Layer2Status = {
      storageFilesCount: store.storageObjects.get(userId)?.length ?? 0,
      cacheRowsCount: store.activityCache.filter((row) => row.userId === userId).length,
    };

    const latestDemoUsage = [...store.activityCache]
      .reverse()
      .find((row) => row.userId === userId && row.eventType === "DATA_USAGE_NOTIFIED");

    return ok({
      user,
      purposes,
      hashLogs,
      chainVerified: verifyConsentHashChain(hashLogs),
      orders,
      layer2Status,
      certificates,
      incidents: store.incidents.slice(0, 20),
      lastDataUsageReceipt: latestDemoUsage?.payload ?? null,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err) {
    logServerError("governance:get", err);
    return fail(500, "Internal error.");
  }
}
