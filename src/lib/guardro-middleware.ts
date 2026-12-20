import "server-only";

import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { getResponderAlertEmails, sendGmailNotification } from "@/lib/server/email";
import { canonicalJson, signCertificate } from "@/lib/server/hash-chain";
import { fail, getClientIp, logServerError, readJsonBody } from "@/lib/server/security";
import { getSupabaseAdmin, STORAGE_BUCKET } from "@/lib/server/supabase";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * Reusable GuardRO governance primitives:
 *  - Per-user SHA-256 hash-chain ledger helpers & verifier (ARCHITECTURE.md v0.2.0 §6)
 *  - withGuardRO(purposeCode, handler) middleware wrapper (ARCHITECTURE.md §5.5)
 *  - Bulk-read anomaly detector (> 50 user rows threshold)
 *  - Foreign-key-safe 2-layer erasure executor (live Supabase + offline fallback)
 *  - Coherent in-memory fallback demo store (matches supabase/seed.sql when env is absent)
 */

export const GENESIS_HASH = "0".repeat(64);
export const BULK_READ_ANOMALY_THRESHOLD = 50;
export const GUIDANCE_ONLY_NOTICE = "Guidance only — does not certify legal compliance.";
export const SCOPE_LIMITATION_NOTICE =
  "Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.";

export type PurposeCode = "marketing_sms" | "order_fulfillment" | "behavioral_analytics";
export type ConsentLogAction = "GRANTED" | "WITHDRAWN" | "BLOCKED_ACTION";
export type BreachAttackType = "BULK_USER_EXPORT" | "UNAUTHORIZED_FIELD_SCRAPE";
export type ErasureTriggerReason = "USER_REQUEST" | "RETENTION_EXPIRY";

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

export interface DataUsageReceipt {
  fieldsAccessed: string[];
  purpose: string;
  notifiedEmail: string;
  timestamp: string;
  auditLogRef: string;
  emailSent: boolean;
  telegramSent: boolean;
  guidanceNotice: string;
}

export interface EmitUsageReceiptOptions {
  purposeLabel: string;
  fieldsAccessed: string[];
  recipientEmail?: string | null;
  auditLogRef?: string;
}

export interface GuardROHandlerContext {
  request: Request;
  userId: string;
  body: Record<string, unknown>;
  ip: string;
  emitUsageReceipt: (options: EmitUsageReceiptOptions) => Promise<DataUsageReceipt>;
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

export interface GovernanceUserRecord {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  retentionExpiresAt: string;
  erasedAt: string | null;
  createdAt: string;
}

export interface GovernanceOrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  productTitle: string;
  amountInr: number;
  createdAt: string;
}

export interface GovernanceConsentRecord {
  id: string;
  userId: string;
  fieldKey: string;
  purposeCode: string;
  plainTitle: string;
  plainDescription: string;
  hindiSummary: string;
  granted: boolean;
  updatedAt: string;
}

export interface Layer2Status {
  storageFilesCount: number;
  cacheRowsCount: number;
}

export interface GovernanceCertificateRecord {
  id: string;
  certificateCode: string;
  userId: string;
  triggerReason: string;
  layersCleared: {
    layer1Postgres: { table: "users"; anonymizedFullName: string; piiColumnsNulled: string[] };
    layer2Storage: { bucket: "user-artifacts"; storageFilesDeleted: number };
    layer2Cache: { table: "activity_cache"; cacheRowsDeleted: number };
  };
  retainedOrdersCount: number;
  signatureHash: string;
  scopeLimitationNotice: string;
  guidanceNotice: string;
  persisted: boolean;
  createdAt: string;
}

export interface GovernanceIncidentRecord {
  id: string;
  incidentCode: string;
  severity: "HIGH" | "CRITICAL";
  anomalyType: string;
  exposedUsersCount: number;
  exposedFields: string[];
  userPlainAlert: string;
  regulatorReportDraft: string;
  createdAt: string;
}

export interface DemoActivityCacheRow {
  id: string;
  userId: string;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface DemoStoreState {
  users: Map<string, GovernanceUserRecord>;
  orders: GovernanceOrderRecord[];
  consents: GovernanceConsentRecord[];
  hashLogs: ConsentHashLogEntry[];
  storageObjects: Map<string, string[]>;
  activityCache: DemoActivityCacheRow[];
  certificates: GovernanceCertificateRecord[];
  incidents: GovernanceIncidentRecord[];
}

const KNOWN_CUSTOMER_NAMES: Readonly<Record<string, string>> = {
  user_402: "Ananya Kulkarni",
  user_108: "Rohan Verma",
  user_315: "Meera Nair",
};

const guardROBodySchema = z.object({
  userId: z.string().trim().min(1).max(64),
});

/* ------------------------------ Formatting ------------------------------ */

export function numericSuffix(userId: string): string {
  const digits = userId.replace(/^user_/, "").replace(/[^0-9a-zA-Z_-]/g, "");
  return digits || "000";
}

export function maskEmail(email: string | null): string | null {
  if (!email) return null;
  const atIndex = email.indexOf("@");
  if (atIndex <= 1) return "****";
  return `${email.slice(0, 2)}****${email.slice(atIndex)}`;
}

export function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (trimmed.length < 4) return "••••";
  return `${trimmed.slice(0, 6)}•••••${trimmed.slice(-3)}`;
}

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
 * Verifies a user's consent hash chain (ordered oldest -> newest).
 * Checks both exact timestamp string and ISO-normalized timestamp to handle
 * Postgres timestamptz serialization (`+00:00` vs `.000Z`).
 */
export function verifyConsentHashChain(
  logs: readonly Pick<
    ConsentHashLogEntry,
    "userId" | "purposeCode" | "action" | "previousHash" | "currentHash" | "createdAt"
  >[],
): boolean {
  let expectedPrev = GENESIS_HASH;
  for (const log of logs) {
    if (log.previousHash !== expectedPrev) return false;
    const direct = computeConsentLogHash({
      userId: log.userId,
      purposeCode: log.purposeCode,
      action: log.action,
      previousHash: log.previousHash,
      timestamp: log.createdAt,
    });
    const parsedDate = new Date(log.createdAt);
    const iso = Number.isNaN(parsedDate.getTime())
      ? direct
      : computeConsentLogHash({
          userId: log.userId,
          purposeCode: log.purposeCode,
          action: log.action,
          previousHash: log.previousHash,
          timestamp: parsedDate.toISOString(),
        });
    if (direct !== log.currentHash && iso !== log.currentHash) {
      return false;
    }
    expectedPrev = log.currentHash;
  }
  return true;
}

/* ------------------------- In-Memory Demo Store ------------------------- */

const globalForDemo = globalThis as typeof globalThis & { __guardroDemoStore?: DemoStoreState };

function buildConsentSeed(
  userId: string,
  grantedMap: Record<PurposeCode, boolean>,
  updatedAt: string,
): GovernanceConsentRecord[] {
  return [
    {
      id: randomUUID(),
      userId,
      fieldKey: "phone",
      purposeCode: "marketing_sms",
      plainTitle: "Promotional SMS",
      plainDescription:
        "We use your phone number only to send promotional offers. Turning this off never blocks orders.",
      hindiSummary:
        "हम आपका फ़ोन नंबर केवल प्रचार ऑफ़र भेजने के लिए उपयोग करते हैं। इसे बंद करने पर ऑर्डर प्रभावित नहीं होंगे।",
      granted: grantedMap.marketing_sms,
      updatedAt,
    },
    {
      id: randomUUID(),
      userId,
      fieldKey: "email, address",
      purposeCode: "order_fulfillment",
      plainTitle: "Order Delivery & Invoices",
      plainDescription: "We use your email and address only to deliver your orders and send invoices.",
      hindiSummary: "हम आपका ईमेल और पता केवल आपके ऑर्डर पहुँचाने और चालान भेजने के लिए उपयोग करते हैं।",
      granted: grantedMap.order_fulfillment,
      updatedAt,
    },
    {
      id: randomUUID(),
      userId,
      fieldKey: "analytics_events",
      purposeCode: "behavioral_analytics",
      plainTitle: "Click Analytics",
      plainDescription:
        "We record which store actions you click to improve ShopBharat. No ads, no data selling.",
      hindiSummary:
        "स्टोर अनुभव बेहतर बनाने के लिए हम आपके क्लिक रिकॉर्ड करते हैं। कोई विज्ञापन नहीं, कोई डेटा बिक्री नहीं।",
      granted: grantedMap.behavioral_analytics,
      updatedAt,
    },
  ];
}

function createInitialDemoStore(): DemoStoreState {
  const nowMs = Date.now();
  const plus180 = new Date(nowMs + 180 * 86_400_000).toISOString();
  const minus1 = new Date(nowMs - 86_400_000).toISOString();

  const users = new Map<string, GovernanceUserRecord>([
    [
      "user_402",
      {
        id: "user_402",
        fullName: "Ananya Kulkarni",
        email: "vinayss8147@gmail.com",
        phone: "+91 99999 12402",
        address: "42 Indiranagar 2nd Stage, Bengaluru, KA 560038",
        retentionExpiresAt: plus180,
        erasedAt: null,
        createdAt: "2026-12-01T09:00:00.000Z",
      },
    ],
    [
      "user_108",
      {
        id: "user_108",
        fullName: "Rohan Verma",
        email: "ramogh38@gmail.com",
        phone: "+91 99999 12108",
        address: "14 Koramangala 4th Block, Bengaluru, KA 560034",
        retentionExpiresAt: plus180,
        erasedAt: null,
        createdAt: "2026-12-05T11:30:00.000Z",
      },
    ],
    [
      "user_315",
      {
        id: "user_315",
        fullName: "Meera Nair",
        email: "vinayakumarkulageri@gmail.com",
        phone: "+91 99999 12315",
        address: "88 Jayanagar 3rd Block, Bengaluru, KA 560011",
        retentionExpiresAt: minus1,
        erasedAt: null,
        createdAt: "2025-12-18T08:15:00.000Z",
      },
    ],
  ]);

  const orders: GovernanceOrderRecord[] = [
    {
      id: randomUUID(),
      orderCode: "#SB-901",
      userId: "user_402",
      productTitle: "Filter Coffee Kit",
      amountInr: 499,
      createdAt: "2026-12-10T10:15:00.000Z",
    },
    {
      id: randomUUID(),
      orderCode: "#SB-904",
      userId: "user_402",
      productTitle: "Brass Diya Set",
      amountInr: 799,
      createdAt: "2026-12-14T16:40:00.000Z",
    },
    {
      id: randomUUID(),
      orderCode: "#SB-812",
      userId: "user_108",
      productTitle: "Handloom Cotton Kurta",
      amountInr: 1299,
      createdAt: "2026-12-08T12:00:00.000Z",
    },
    {
      id: randomUUID(),
      orderCode: "#SB-705",
      userId: "user_315",
      productTitle: "Filter Coffee Kit",
      amountInr: 499,
      createdAt: "2025-12-19T09:20:00.000Z",
    },
  ];

  const consents: GovernanceConsentRecord[] = [
    ...buildConsentSeed(
      "user_402",
      { marketing_sms: true, order_fulfillment: true, behavioral_analytics: false },
      "2026-12-01T09:00:00.000Z",
    ),
    ...buildConsentSeed(
      "user_108",
      { marketing_sms: false, order_fulfillment: false, behavioral_analytics: false },
      "2026-12-05T11:30:00.000Z",
    ),
    ...buildConsentSeed(
      "user_315",
      { marketing_sms: true, order_fulfillment: true, behavioral_analytics: true },
      "2025-12-18T08:15:00.000Z",
    ),
  ];

  const hashLogs: ConsentHashLogEntry[] = [
    {
      id: "00000000-0000-4000-8000-000000000402",
      userId: "user_402",
      purposeCode: "marketing_sms",
      action: "GRANTED",
      previousHash: GENESIS_HASH,
      currentHash: computeConsentLogHash({
        userId: "user_402",
        purposeCode: "marketing_sms",
        action: "GRANTED",
        previousHash: GENESIS_HASH,
        timestamp: "2026-12-01T09:00:00.000Z",
      }),
      createdAt: "2026-12-01T09:00:00.000Z",
      persisted: false,
    },
    {
      id: "00000000-0000-4000-8000-000000000108",
      userId: "user_108",
      purposeCode: "marketing_sms",
      action: "WITHDRAWN",
      previousHash: GENESIS_HASH,
      currentHash: computeConsentLogHash({
        userId: "user_108",
        purposeCode: "marketing_sms",
        action: "WITHDRAWN",
        previousHash: GENESIS_HASH,
        timestamp: "2026-12-05T11:30:00.000Z",
      }),
      createdAt: "2026-12-05T11:30:00.000Z",
      persisted: false,
    },
    {
      id: "00000000-0000-4000-8000-000000000315",
      userId: "user_315",
      purposeCode: "order_fulfillment",
      action: "GRANTED",
      previousHash: GENESIS_HASH,
      currentHash: computeConsentLogHash({
        userId: "user_315",
        purposeCode: "order_fulfillment",
        action: "GRANTED",
        previousHash: GENESIS_HASH,
        timestamp: "2025-12-18T08:15:00.000Z",
      }),
      createdAt: "2025-12-18T08:15:00.000Z",
      persisted: false,
    },
  ];

  const storageObjects = new Map<string, string[]>([
    ["user_402", ["user_402/session-analytics.json", "user_402/invoices/SB-901.json"]],
    ["user_108", ["user_108/invoices/SB-812.json"]],
    ["user_315", ["user_315/session-analytics.json"]],
  ]);

  const activityCache: DemoActivityCacheRow[] = [
    {
      id: "10000000-0000-4000-8000-000000000401",
      userId: "user_402",
      eventType: "ORDER_PLACED",
      payload: { orderCode: "#SB-901", productTitle: "Filter Coffee Kit", amountInr: 499 },
      createdAt: "2026-12-10T10:15:00.000Z",
    },
    {
      id: "10000000-0000-4000-8000-000000000402",
      userId: "user_402",
      eventType: "INVOICE_GENERATED",
      payload: {
        orderCode: "#SB-904",
        productTitle: "Brass Diya Set",
        amountInr: 799,
        objectPath: "user_402/session-analytics.json",
      },
      createdAt: "2026-12-14T16:40:00.000Z",
    },
  ];

  return {
    users,
    orders,
    consents,
    hashLogs,
    storageObjects,
    activityCache,
    certificates: [],
    incidents: [],
  };
}

export function getDemoStore(): DemoStoreState {
  if (!globalForDemo.__guardroDemoStore) {
    globalForDemo.__guardroDemoStore = createInitialDemoStore();
  }
  return globalForDemo.__guardroDemoStore;
}

export function appendDemoHashLog(
  userId: string,
  purposeCode: string,
  action: ConsentLogAction,
): ConsentHashLogEntry {
  const store = getDemoStore();
  const userLogs = store.hashLogs.filter((l) => l.userId === userId);
  const previousHash = userLogs.at(-1)?.currentHash ?? GENESIS_HASH;
  const timestamp = new Date().toISOString();
  const currentHash = computeConsentLogHash({ userId, purposeCode, action, previousHash, timestamp });
  const entry: ConsentHashLogEntry = {
    id: randomUUID(),
    userId,
    purposeCode,
    action,
    previousHash,
    currentHash,
    createdAt: timestamp,
    persisted: false,
  };
  store.hashLogs.push(entry);
  return entry;
}

/**
 * Appends an immutable event to `consent_hash_logs` for the given user.
 * When Supabase is unavailable, appends to the in-memory demo store (`persisted: false`).
 */
export async function appendConsentHashLog(
  db: SupabaseClient | null,
  input: { userId: string; purposeCode: string; action: ConsentLogAction },
): Promise<ConsentHashLogEntry> {
  if (!db) {
    return appendDemoHashLog(input.userId, input.purposeCode, input.action);
  }

  const timestamp = new Date().toISOString();
  let previousHash = GENESIS_HASH;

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

  const currentHash = computeConsentLogHash({
    userId: input.userId,
    purposeCode: input.purposeCode,
    action: input.action,
    previousHash,
    timestamp,
  });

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

    if (error) logServerError("guardro-middleware:hash-insert", error);
  } catch (err) {
    logServerError("guardro-middleware:hash-insert", err);
  }

  return appendDemoHashLog(input.userId, input.purposeCode, input.action);
}

/* ------------------ Real-Time Data Usage Receipt Helper ----------------- */

const TELEGRAM_RECEIPT_TIMEOUT_MS = 5_500;

async function sendTelegramUsageAlert(text: string): Promise<boolean> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!botToken || !chatId) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEGRAM_RECEIPT_TIMEOUT_MS);
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      logServerError("usage-receipt:telegram", `HTTP ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    logServerError("usage-receipt:telegram", timedOut ? "timeout" : "request failed");
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Emits a Real-Time Data Usage Transparency Receipt via Gmail/SMTP and Telegram
 * whenever NammaCart accesses personal data, naming exact fields, purpose, timestamp,
 * and the latest SHA-256 audit hash reference.
 */
export async function emitDataUsageReceipt(options: {
  userId: string;
  purposeCode: PurposeCode;
  purposeLabel: string;
  fieldsAccessed: string[];
  recipientEmail?: string | null;
  auditLogRef?: string;
}): Promise<DataUsageReceipt> {
  const timestamp = new Date().toISOString();
  const db = getSupabaseAdmin();

  let targetEmail = options.recipientEmail?.trim() || "";
  let auditLogRef = options.auditLogRef?.trim() || "";

  if (db) {
    const [userRes, logRes] = await Promise.all([
      !targetEmail
        ? db.from("users").select("email, erased_at").eq("id", options.userId).maybeSingle()
        : Promise.resolve({ data: null }),
      !auditLogRef
        ? db
            .from("consent_hash_logs")
            .select("current_hash")
            .eq("user_id", options.userId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    if (
      !targetEmail &&
      userRes.data &&
      userRes.data.erased_at === null &&
      typeof userRes.data.email === "string"
    ) {
      targetEmail = userRes.data.email.trim();
    }
    if (!auditLogRef && logRes.data && typeof logRes.data.current_hash === "string") {
      auditLogRef = logRes.data.current_hash;
    }
  } else {
    const store = getDemoStore();
    if (!targetEmail) {
      const demoUser = store.users.get(options.userId);
      if (demoUser && !demoUser.erasedAt && demoUser.email) {
        targetEmail = demoUser.email.trim();
      }
    }
    if (!auditLogRef) {
      const latestLog = store.hashLogs.filter((l) => l.userId === options.userId).at(-1);
      if (latestLog?.currentHash) auditLogRef = latestLog.currentHash;
    }
  }

  if (!targetEmail) {
    targetEmail = getResponderAlertEmails()[0] ?? "unconfigured";
  }
  if (!auditLogRef) {
    auditLogRef = GENESIS_HASH;
  }

  const fieldsList = options.fieldsAccessed.join(", ");
  const subject = `GuardRO Data Usage Alert: NammaCart accessed your ${fieldsList}`;
  const body = [
    `GuardRO Real-Time Data Usage Receipt`,
    ``,
    `Account: ${options.userId}`,
    `Data Fields Accessed: ${fieldsList}`,
    `Purpose: ${options.purposeLabel} (${options.purposeCode})`,
    `Timestamp (UTC): ${timestamp}`,
    `SHA-256 Audit Log Reference: ${auditLogRef}`,
    ``,
    `You are in control: you can review or withdraw consent for this purpose anytime inside NammaCart Privacy Settings.`,
    ``,
    GUIDANCE_ONLY_NOTICE,
  ].join("\n");

  const [emailResult, telegramSent] = await Promise.all([
    targetEmail !== "unconfigured"
      ? sendGmailNotification({ to: targetEmail, subject, text: body })
      : Promise.resolve({ sent: false, recipientEmail: null, recipients: [] }),
    sendTelegramUsageAlert(`${subject}\nPurpose: ${options.purposeLabel}\nAccount: ${options.userId}\nSHA-256 Ref: ${auditLogRef.slice(0, 16)}…`),
  ]);

  const receipt: DataUsageReceipt = {
    fieldsAccessed: options.fieldsAccessed,
    purpose: options.purposeLabel,
    notifiedEmail: emailResult.recipientEmail ?? targetEmail,
    timestamp,
    auditLogRef,
    emailSent: emailResult.sent,
    telegramSent,
    guidanceNotice: GUIDANCE_ONLY_NOTICE,
  };

  // Record transparency receipt in Layer 2 activity_cache (non-blocking best effort).
  if (db) {
    try {
      await db.from("activity_cache").insert({
        user_id: options.userId,
        event_type: "DATA_USAGE_NOTIFIED",
        payload: receipt as unknown as Record<string, unknown>,
      });
    } catch (err) {
      logServerError("usage-receipt:cache-insert", err);
    }
  } else {
    getDemoStore().activityCache.push({
      id: randomUUID(),
      userId: options.userId,
      eventType: "DATA_USAGE_NOTIFIED",
      payload: receipt as unknown as Record<string, unknown>,
      createdAt: timestamp,
    });
  }

  return receipt;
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
      let granted = false;
      let isErased = false;
      let userExists = false;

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

        userExists = Boolean(userRow);
        isErased = Boolean(userRow && userRow.erased_at !== null);
        granted = Boolean(consentRow && consentRow.granted === true);
      } else {
        const store = getDemoStore();
        const user = store.users.get(userId);
        const consent = store.consents.find((c) => c.userId === userId && c.purposeCode === purposeCode);
        userExists = Boolean(user);
        isErased = Boolean(user?.erasedAt);
        granted = Boolean(consent?.granted);
      }

      if (!userExists) {
        return fail(404, "Customer not found.");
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
        emitUsageReceipt: (opts) =>
          emitDataUsageReceipt({
            userId,
            purposeCode,
            purposeLabel: opts.purposeLabel,
            fieldsAccessed: opts.fieldsAccessed,
            recipientEmail: opts.recipientEmail,
            auditLogRef: opts.auditLogRef,
          }),
      });
    } catch (err) {
      logServerError("guardro-middleware:wrapper", err);
      return fail(500, "Internal error.");
    }
  };
}

/* --------------------- FK-Safe 2-Layer Erasure Helper ------------------- */

export async function executeTwoLayerErasure(
  userId: string,
  triggerReason: ErasureTriggerReason,
): Promise<
  | { ok: true; certificate: GovernanceCertificateRecord; retainedOrdersCount: number }
  | { ok: false; status: 404 | 500; error: string }
> {
  const db = getSupabaseAdmin();
  const suffix = numericSuffix(userId);
  const anonymizedName = `ANONYMIZED_${suffix}`;
  const nowIso = new Date().toISOString();
  const certificateCode = `GRO-CERT-${suffix}-${Math.floor(Date.now() / 1000)}`;

  if (db) {
    try {
      const { data: userRow, error: userErr } = await db
        .from("users")
        .select("id, erased_at")
        .eq("id", userId)
        .maybeSingle();

      if (userErr) {
        logServerError("erasure:user-read", userErr);
        return { ok: false, status: 500, error: "Internal error." };
      }
      if (!userRow) {
        return { ok: false, status: 404, error: "Customer not found." };
      }

      // Idempotent replay if already erased
      if (userRow.erased_at !== null) {
        const [{ data: existingCert }, { count: ordersCount }] = await Promise.all([
          db
            .from("erasure_certificates")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          db.from("orders").select("id", { count: "exact", head: true }).eq("user_id", userId),
        ]);

        const retainedOrdersCount = ordersCount ?? (existingCert?.retained_orders_count as number | undefined) ?? 0;
        if (existingCert) {
          return {
            ok: true,
            retainedOrdersCount,
            certificate: {
              id: String(existingCert.id),
              certificateCode: String(existingCert.certificate_code),
              userId: String(existingCert.user_id),
              triggerReason: String(existingCert.trigger_reason),
              layersCleared: existingCert.layers_cleared as GovernanceCertificateRecord["layersCleared"],
              retainedOrdersCount,
              signatureHash: String(existingCert.signature_hash),
              scopeLimitationNotice: String(existingCert.scope_limitation_notice),
              guidanceNotice: GUIDANCE_ONLY_NOTICE,
              persisted: true,
              createdAt: String(existingCert.created_at),
            },
          };
        }
      }

      // 1. Layer 2 Storage purge
      let storageFilesDeleted = 0;
      const { data: storageList, error: listErr } = await db.storage.from(STORAGE_BUCKET).list(userId, { limit: 100 });
      if (listErr) {
        logServerError("erasure:storage-list", listErr);
      } else if (storageList && storageList.length > 0) {
        const paths = storageList.filter((item) => item.name).map((item) => `${userId}/${item.name}`);
        if (paths.length > 0) {
          const { error: removeErr } = await db.storage.from(STORAGE_BUCKET).remove(paths);
          if (removeErr) {
            logServerError("erasure:storage-remove", removeErr);
          } else {
            storageFilesDeleted = paths.length;
          }
        }
      }

      // 2. Layer 2 activity_cache purge
      const { data: deletedCache, error: cacheErr } = await db
        .from("activity_cache")
        .delete()
        .eq("user_id", userId)
        .select("id");
      if (cacheErr) logServerError("erasure:cache-delete", cacheErr);
      const cacheRowsDeleted = deletedCache?.length ?? 0;

      // 3. Layer 1 FK-safe PII anonymization (orders stay untouched via ON DELETE RESTRICT)
      const { error: anonErr } = await db
        .from("users")
        .update({
          full_name: anonymizedName,
          email: null,
          phone: null,
          address: null,
          erased_at: nowIso,
        })
        .eq("id", userId);
      if (anonErr) {
        logServerError("erasure:user-anonymize", anonErr);
        return { ok: false, status: 500, error: "Internal error." };
      }

      await db.from("consents").update({ granted: false, updated_at: nowIso }).eq("user_id", userId);

      const { count: ordersCount } = await db
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId);
      const retainedOrdersCount = ordersCount ?? 0;

      const layersCleared = {
        layer1Postgres: {
          table: "users" as const,
          anonymizedFullName: anonymizedName,
          piiColumnsNulled: ["email", "phone", "address"],
        },
        layer2Storage: { bucket: "user-artifacts" as const, storageFilesDeleted },
        layer2Cache: { table: "activity_cache" as const, cacheRowsDeleted },
      };

      const { signature } = signCertificate(
        canonicalJson({
          certificateCode,
          userId,
          triggerReason,
          layersCleared,
          retainedOrdersCount,
          scopeLimitationNotice: SCOPE_LIMITATION_NOTICE,
          createdAt: nowIso,
        }),
      );

      let certificateId: string = randomUUID();
      let persisted = false;
      const { data: insertedCert, error: certErr } = await db
        .from("erasure_certificates")
        .insert({
          certificate_code: certificateCode,
          user_id: userId,
          trigger_reason: triggerReason,
          layers_cleared: layersCleared,
          retained_orders_count: retainedOrdersCount,
          signature_hash: signature,
          scope_limitation_notice: SCOPE_LIMITATION_NOTICE,
        })
        .select("id, created_at")
        .single();

      if (!certErr && insertedCert && typeof insertedCert.id === "string") {
        certificateId = insertedCert.id;
        persisted = true;
      } else if (certErr) {
        logServerError("erasure:cert-insert", certErr);
      }

      return {
        ok: true,
        retainedOrdersCount,
        certificate: {
          id: certificateId,
          certificateCode,
          userId,
          triggerReason,
          layersCleared,
          retainedOrdersCount,
          signatureHash: signature,
          scopeLimitationNotice: SCOPE_LIMITATION_NOTICE,
          guidanceNotice: GUIDANCE_ONLY_NOTICE,
          persisted,
          createdAt:
            insertedCert && typeof insertedCert.created_at === "string" ? insertedCert.created_at : nowIso,
        },
      };
    } catch (err) {
      logServerError("erasure:execute", err);
      return { ok: false, status: 500, error: "Internal error." };
    }
  }

  // Fallback in-memory demo store path (when Supabase env vars are unconfigured locally)
  const store = getDemoStore();
  const user = store.users.get(userId);
  if (!user) {
    return { ok: false, status: 404, error: "Customer not found." };
  }

  const retainedOrdersCount = store.orders.filter((o) => o.userId === userId).length;
  if (user.erasedAt) {
    const existing = [...store.certificates].reverse().find((c) => c.userId === userId);
    if (existing) {
      return { ok: true, certificate: existing, retainedOrdersCount };
    }
  }

  const storageFilesDeleted = store.storageObjects.get(userId)?.length ?? 0;
  store.storageObjects.set(userId, []);

  const beforeCacheCount = store.activityCache.length;
  store.activityCache = store.activityCache.filter((row) => row.userId !== userId);
  const cacheRowsDeleted = beforeCacheCount - store.activityCache.length;

  user.fullName = anonymizedName;
  user.email = null;
  user.phone = null;
  user.address = null;
  user.erasedAt = nowIso;

  for (const consent of store.consents) {
    if (consent.userId === userId) {
      consent.granted = false;
      consent.updatedAt = nowIso;
    }
  }

  const layersCleared = {
    layer1Postgres: {
      table: "users" as const,
      anonymizedFullName: anonymizedName,
      piiColumnsNulled: ["email", "phone", "address"],
    },
    layer2Storage: { bucket: "user-artifacts" as const, storageFilesDeleted },
    layer2Cache: { table: "activity_cache" as const, cacheRowsDeleted },
  };

  const { signature } = signCertificate(
    canonicalJson({
      certificateCode,
      userId,
      triggerReason,
      layersCleared,
      retainedOrdersCount,
      scopeLimitationNotice: SCOPE_LIMITATION_NOTICE,
      createdAt: nowIso,
    }),
  );

  const certificate: GovernanceCertificateRecord = {
    id: randomUUID(),
    certificateCode,
    userId,
    triggerReason,
    layersCleared,
    retainedOrdersCount,
    signatureHash: signature,
    scopeLimitationNotice: SCOPE_LIMITATION_NOTICE,
    guidanceNotice: GUIDANCE_ONLY_NOTICE,
    persisted: false,
    createdAt: nowIso,
  };
  store.certificates.push(certificate);

  return { ok: true, certificate, retainedOrdersCount };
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

