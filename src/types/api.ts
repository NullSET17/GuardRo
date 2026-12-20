/**
 * GuardRO × ShopBharat API contracts (Person B).
 * Mirrors ARCHITECTURE.md v0.2.0 §4–§5. Wire JSON is camelCase.
 * Every route except `GET /api/health` uses {@link ApiResponse}.
 * Clients never touch Postgres or Storage; these shapes are the route-handler boundary.
 */

/** Universal envelope for every `/api/**` route except `GET /api/health`. */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Sanitized failure body (`fail()`).
 * HTTP status carries the code (`400` | `403` | `404` | `409` | `429` | `500` | `503` | `504`).
 * `data` is set for the marketing middleware `403`, which also appends a ledger row.
 */
export interface ApiErrorResponse<T = undefined> {
  success: false;
  error: string;
  data?: T;
}

/**
 * Exact disclaimer copy. UI banner, erasure certificates, and breach drafts must use these strings.
 * `guidanceOnly` is the persistent banner on `/` and `/incidents`.
 * `thirdPartyScope` is stored on Layer 1 `erasure_certificates.scope_limitation_notice`.
 */
export interface MandatoryDisclaimers {
  readonly guidanceOnly: "Guidance tool only — does not certify legal compliance.";
  readonly thirdPartyScope: "Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.";
  readonly guidanceDraftStamp: "Guidance Draft — Not Legal Certification";
}

export const MANDATORY_DISCLAIMERS = {
  guidanceOnly: "Guidance tool only — does not certify legal compliance.",
  thirdPartyScope:
    "Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.",
  guidanceDraftStamp: "Guidance Draft — Not Legal Certification",
} as const satisfies MandatoryDisclaimers;

/** Judging customer `user_402` (Ananya Kulkarni), plus demo customers `user_108` and `user_315`. */
export type DemoCustomerId = "user_402" | "user_108" | "user_315";

/**
 * Customer id on the wire.
 * `GET /api/governance/[userId]` accepts `user_<digits>`. Mutating bodies accept any 1–64 character id.
 * The `(string & {})` member keeps the three demo ids visible to autocomplete.
 */
export type CustomerId = DemoCustomerId | (string & {});

/** Workstation language for consent cards and Web Speech (`en-IN` / `hi-IN`). Not a `.strict()` body field. */
export type SupportedLocale = "en" | "hi";

export const SPEECH_LOCALE = {
  en: "en-IN",
  hi: "hi-IN",
} as const satisfies Record<SupportedLocale, string>;

/**
 * Point-by-point purpose codes. One purpose per card — never a bundled grant.
 * `phone` → `marketing_sms` (Promotional SMS).
 * `email, address` → `order_fulfillment` (Order Delivery & Invoices).
 * `analytics_events` → `behavioral_analytics` (Click Analytics).
 * Layer 1: `consents.purpose_code`, `consent_hash_logs.purpose_code`.
 */
export type PurposeCode = "marketing_sms" | "order_fulfillment" | "behavioral_analytics";

/** Same union as {@link PurposeCode}. */
export type ConsentPurposeKey = PurposeCode;

/** `consents.field_key` values for the three ShopBharat purpose cards. */
export type ConsentFieldKey = "phone" | "email, address" | "analytics_events";

/**
 * Append-only ledger actions. Layer 1: `consent_hash_logs.action`
 * (`CHECK` allows only these three; trigger rejects `UPDATE` and `DELETE`).
 */
export type ConsentAction = "GRANTED" | "WITHDRAWN" | "BLOCKED_ACTION";

/** Same union as {@link ConsentAction}. */
export type LedgerEventType = ConsentAction;

/** `POST /api/erasure/execute` and `erasure_certificates.trigger_reason`. */
export type ErasureTriggerReason = "USER_REQUEST" | "RETENTION_EXPIRY";

/** `POST /api/breach/simulate` attack selector. Layer 1: `breach_incidents.anomaly_type`. */
export type BreachAttackType = "BULK_USER_EXPORT" | "UNAUTHORIZED_FIELD_SCRAPE";

/** Layer 1: `breach_incidents.severity` (`HIGH` for field scrape, `CRITICAL` for bulk export). */
export type BreachSeverity = "HIGH" | "CRITICAL";

/** Personal fields a bulk read / field scrape can expose. Payment data is out of scope. */
export type ExposedPersonalField = "email" | "phone" | "address";

/** Fixed ShopBharat catalog ids. Quick Order rejects ids outside this set when pricing is enforced. */
export type ShopBharatProductId = "SB-COFFEE-499" | "SB-KURTA-1299" | "SB-DIYA-799";

/** Storefront strip metadata for the three Indian D2C products on `/`. */
export interface ShopBharatProduct {
  readonly productId: ShopBharatProductId;
  readonly productTitle: string;
  readonly hindiLabel: string;
  readonly amountInr: number;
}

/** Filter Coffee Kit ₹499, Handloom Cotton Kurta ₹1,299, Brass Diya Set ₹799. */
export const SHOPBHARAT_PRODUCTS = [
  {
    productId: "SB-COFFEE-499",
    productTitle: "Filter Coffee Kit",
    hindiLabel: "फ़िल्टर कॉफ़ी किट",
    amountInr: 499,
  },
  {
    productId: "SB-KURTA-1299",
    productTitle: "Handloom Cotton Kurta",
    hindiLabel: "हथकरघा सूती कुर्ता",
    amountInr: 1299,
  },
  {
    productId: "SB-DIYA-799",
    productTitle: "Brass Diya Set",
    hindiLabel: "पीतल दीया सेट",
    amountInr: 799,
  },
] as const satisfies readonly ShopBharatProduct[];

/**
 * Layer 1 `users` row as returned to the workstation.
 * Erasure anonymizes in place (`fullName` → `ANONYMIZED_<n>`, PII nulled, `erasedAt` set). The row is never deleted.
 */
export interface UserRecord {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  retentionExpiresAt: string;
  erasedAt: string | null;
  createdAt: string;
}

/**
 * Layer 1 `orders` row. `user_id` is `ON DELETE RESTRICT`, so erasure keeps every order and breaks no foreign key.
 * `productTitle` is `orders.product_title`. Active-order count on `/` is `orders.length`.
 */
export interface OrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  productTitle: string;
  amountInr: number;
  createdAt: string;
}

/**
 * Layer 1 `consents` row (`UNIQUE (user_id, purpose_code)`).
 * `plainTitle` / `plainDescription` are English; `hindiSummary` is the हिन्दी card copy.
 */
export interface ConsentPurposeRecord {
  id: string;
  userId: string;
  fieldKey: string;
  purposeCode: PurposeCode | string;
  plainTitle: string;
  plainDescription: string;
  hindiSummary: string;
  granted: boolean;
  updatedAt: string;
}

/**
 * Layer 1 `consent_hash_logs` link.
 * `currentHash = sha256(userId|purposeCode|action|previousHash|timestamp)` (UTF-8, lowercase hex).
 * Genesis `previousHash` is 64 zeroes. `timestamp` is the ISO string stored in `createdAt`.
 */
export interface ConsentHashLogRecord {
  id: string;
  userId: string;
  purposeCode: PurposeCode | string;
  action: ConsentAction;
  previousHash: string;
  currentHash: string;
  createdAt: string;
}

/** Layer 2 counts: private bucket `user-artifacts` objects for the user, plus `activity_cache` rows. */
export interface Layer2Status {
  storageFilesCount: number;
  cacheRowsCount: number;
}

/** Layer 1 slice of `erasure_certificates.layers_cleared`. Table `users` is anonymized, not dropped. */
export interface Layer1PostgresErasure {
  table: "users";
  anonymizedFullName: string;
  piiColumnsNulled: readonly string[];
}

/** Layer 2 slice: objects deleted under `user-artifacts/{userId}/`. */
export interface Layer2StorageErasure {
  bucket: "user-artifacts";
  storageFilesDeleted: number;
}

/** Layer 2 slice: `activity_cache` rows deleted for the user. */
export interface Layer2CacheErasure {
  table: "activity_cache";
  cacheRowsDeleted: number;
}

/**
 * Layer 1 `erasure_certificates` row.
 * `signatureHash` is HMAC-SHA256 (`GUARDRO_SIGNING_SECRET`) or a demo SHA-256 when the secret is absent.
 * `scopeLimitationNotice` must equal {@link MANDATORY_DISCLAIMERS.thirdPartyScope}.
 */
export interface ErasureCertificateRecord {
  id: string;
  certificateCode: string;
  userId: string;
  triggerReason: ErasureTriggerReason | string;
  layersCleared: {
    layer1Postgres: Layer1PostgresErasure;
    layer2Storage: Layer2StorageErasure;
    layer2Cache: Layer2CacheErasure;
  };
  retainedOrdersCount: number;
  signatureHash: string;
  scopeLimitationNotice: string;
  createdAt: string;
}

/**
 * Layer 1 `breach_incidents` row.
 * `userPlainAlert` includes the guidance-only line.
 * `regulatorReportDraft` is copy-ready and starts with the guidance-draft stamp.
 */
export interface BreachIncidentRecord {
  id: string;
  incidentCode: string;
  severity: BreachSeverity;
  anomalyType: BreachAttackType | string;
  exposedUsersCount: number;
  exposedFields: readonly string[];
  userPlainAlert: string;
  regulatorReportDraft: string;
  createdAt: string;
}

/**
 * `GET /api/governance/[userId]` payload for `/` and the `/incidents` history feed.
 * Layer 1: `users`, `orders`, `consents`, `consent_hash_logs`, `erasure_certificates`, `breach_incidents`.
 * Layer 2: `layer2Status` (`user-artifacts` + `activity_cache`).
 * `chainVerified` walks the hash chain oldest → newest.
 */
export interface GovernanceSnapshot {
  user: UserRecord;
  purposes: readonly ConsentPurposeRecord[];
  hashLogs: readonly ConsentHashLogRecord[];
  chainVerified: boolean;
  orders: readonly OrderRecord[];
  layer2Status: Layer2Status;
  certificates: readonly ErasureCertificateRecord[];
  incidents: readonly BreachIncidentRecord[];
  latencyMs: number;
}

/** `GET /api/health` — raw JSON, not wrapped in {@link ApiResponse}. Booleans only; no secret values. */
export interface HealthResponse {
  status: "ok";
  timestamp: string;
  readiness: {
    aiKeyPresent: boolean;
    supabasePresent: boolean;
  };
}

/** `GET /api/governance/[userId]`. Path `userId` matches `user_<digits>`. */
export type GovernanceGetResponse = ApiResponse<GovernanceSnapshot>;

/**
 * `POST /api/orders/quick`.
 * Inserts Layer 1 `orders` and writes Layer 2 `activity_cache` plus `user-artifacts/{userId}/`.
 * `409` when `users.erased_at` is already set.
 */
export interface QuickOrderRequest {
  userId: string;
  productId: ShopBharatProductId | string;
  productTitle: string;
  amountInr: number;
}

/** `POST /api/orders/quick` success `data`. */
export interface QuickOrderResult {
  order: OrderRecord;
  layer2Status: Layer2Status;
}

export type QuickOrderResponse = ApiResponse<QuickOrderResult>;

/**
 * `POST /api/consent/toggle`.
 * Updates Layer 1 `consents` and appends one `consent_hash_logs` row.
 * `action` is `GRANTED` when `granted` is true, otherwise `WITHDRAWN`.
 */
export interface ConsentToggleRequest {
  userId: string;
  purposeCode: PurposeCode | string;
  granted: boolean;
}

/** `POST /api/consent/toggle` success `data`. Chain badge uses `GovernanceSnapshot.chainVerified` after refresh. */
export interface ConsentToggleResult {
  purpose: ConsentPurposeRecord;
  logEntry: ConsentHashLogRecord;
}

export type ConsentToggleResponse = ApiResponse<ConsentToggleResult>;

/**
 * `POST /api/actions/marketing`.
 * Wrapped by `withGuardRO("marketing_sms", handler)`. No SMS is sent.
 * `campaignText` is optional and capped at 10,000 characters.
 */
export interface MarketingActionRequest {
  userId: string;
  campaignText?: string;
  customerName?: string;
  customerPhone?: string;
  recipientEmail?: string;
}

/** `200` when `consents.granted` is true for `marketing_sms` and the user is not erased. */
export interface MarketingActionAllowed {
  sent: true;
  recipientPhone: string;
  channel?: string;
  emailSent?: boolean;
  telegramSent?: boolean;
  recipientEmail?: string | null;
}

export interface MarketingActionAllowedResponse {
  success: true;
  data: MarketingActionAllowed;
}

/**
 * `403` when promotional SMS consent is withdrawn or the user is erased.
 * Middleware appends `BLOCKED_ACTION` to Layer 1 `consent_hash_logs` and does not run the handler.
 */
export interface MarketingActionBlockedData {
  blocked: true;
  logEntry: ConsentHashLogRecord;
}

export interface MarketingActionBlockedResponse extends ApiErrorResponse<MarketingActionBlockedData> {
  success: false;
  error: string;
  data: MarketingActionBlockedData;
}

export type MarketingActionResponse = MarketingActionAllowedResponse | MarketingActionBlockedResponse;

/**
 * `POST /api/erasure/execute`.
 * Foreign-key-safe 2-layer erasure. `triggerReason` defaults to `USER_REQUEST` on the Erase My Data control.
 * Repeat calls after `erased_at` is set return the existing certificate (idempotent).
 */
export interface ErasureExecuteRequest {
  userId: string;
  triggerReason?: ErasureTriggerReason;
}

/** `POST /api/erasure/execute` success `data`. Orders stay; PII does not. */
export interface ErasureExecuteResult {
  certificate: ErasureCertificateRecord;
  retainedOrdersCount: number;
}

export type ErasureExecuteResponse = ApiResponse<ErasureExecuteResult>;

/**
 * `POST /api/retention/simulate`.
 * 365-day DPDP retention expiry. Body is only `userId`.
 * Runs the §5.6 erasure flow with `triggerReason: "RETENTION_EXPIRY"` after `advanceNotice`.
 */
export interface RetentionSimulateRequest {
  userId: string;
}

/** `POST /api/retention/simulate` success `data`. */
export interface RetentionSimulateResult {
  advanceNotice: string;
  certificate: ErasureCertificateRecord;
  retainedOrdersCount: number;
}

export type RetentionSimulateResponse = ApiResponse<RetentionSimulateResult>;

/**
 * `POST /api/breach/simulate`.
 * Anomaly rule: Bulk Read > 50 user rows.
 * Blast radius is fixed by the handler: 500 users (including `targetUserId` or `user_402`)
 * and fields `email`, `phone`, `address`.
 * Gemini JSON mode, ≤ 9000ms, deterministic fallback. Persists Layer 1 `breach_incidents`.
 */
export interface BreachSimulateRequest {
  attackType: BreachAttackType;
  targetUserId?: string;
  recipientEmail?: string;
}

/** `POST /api/breach/simulate` success `data`. */
export interface BreachSimulateResult {
  incident: BreachIncidentRecord;
  emailSent?: boolean;
  recipientEmail?: string | null;
}

export type BreachSimulateResponse = ApiResponse<BreachSimulateResult>;

