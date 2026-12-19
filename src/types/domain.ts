/**
 * OWNER: Person B. GuardRO domain contracts — MUST mirror ARCHITECTURE.md exactly.
 * Change ARCHITECTURE.md first (Person A), then update these types.
 */

export type CustomerId = "user_402" | "user_108" | "user_315";

export type Locale = "en" | "hi";

export type PurposeKey = "promotional_sms" | "order_delivery" | "click_analytics";

export type PersonalField = "phone" | "email" | "address" | "analytics_events" | "full_name";

export type LedgerEventType =
  | "GRANTED"
  | "WITHDRAWN"
  | "BLOCKED_ACTION"
  | "RETENTION_NOTICE"
  | "ERASURE_EXECUTED";

export type ProductSku = "SB-COFFEE-499" | "SB-KURTA-1299" | "SB-DIYA-799";

export interface Product {
  sku: ProductSku;
  name: string;
  nameHi: string;
  priceInr: number;
  imageUrl: string;
}

export interface ConsentPurpose {
  key: PurposeKey;
  fields: PersonalField[];
  title: Record<Locale, string>;
  plainLanguage: Record<Locale, string>;
}

export interface ConsentState {
  purpose: PurposeKey;
  granted: boolean;
  updatedAt: string;
}

export type ConsentRecord = ConsentState;

export interface LedgerEntry {
  id: number;
  userId: CustomerId;
  eventType: LedgerEventType;
  purpose: PurposeKey | null;
  /** Canonical JSON string — contains NO personal data, only field names / purposes / outcomes. */
  payloadText: string;
  hashedAt: string;
  previousHash: string;
  currentHash: string;
}

export interface MaskedCustomer {
  id: CustomerId;
  displayName: string;
  fullName: string;
  maskedEmail: string | null;
  maskedPhone: string | null;
  city: string | null;
  isAnonymized: boolean;
  erasedAt?: string | null;
  anonymizedLabel?: string | null;
  retentionExpiresAt: string | null;
}

export interface SnapshotOrderItem {
  id: number;
  orderNumber: string;
  userId: CustomerId;
  productSku: ProductSku;
  productName: string;
  amountInr: number;
  createdAt: string;
}

export interface StorageArtifact {
  id: string;
  path: string;
  deleted: boolean;
}

export type LayerStatus = "present" | "wiped" | "unavailable";

export interface LineageStatus {
  layer1Postgres: LayerStatus;
  layer2Storage: LayerStatus;
  storageObjectCount: number;
  activityCacheRows: number;
  intactOrdersCount: number;
}

export interface GovernanceSnapshot {
  customer: MaskedCustomer;
  consents: ConsentState[];
  ledger: LedgerEntry[];
  chainValid: boolean;
  lineage: LineageStatus;
  activeOrdersCount: number;
  orders: SnapshotOrderItem[];
  artifacts: StorageArtifact[];
}

export interface OrderRecord {
  id: string;
  userId: CustomerId;
  sku: ProductSku;
  amountInr: number;
  status: "placed";
  createdAt: string;
}

export interface QuickOrderResult {
  order: OrderRecord;
  activeOrdersCount: number;
  idempotentReplay: boolean;
}

export interface ConsentToggleResult {
  consent: ConsentState;
  ledgerEntry: LedgerEntry;
}

export interface MarketingActionResult {
  allowed: boolean;
  /** "Simulated SMS queued" or "403 Blocked by GuardRO Middleware". */
  message: string;
  ledgerEntry: LedgerEntry | null;
}

export interface ErasureCertificate {
  certificateId: string;
  userId: CustomerId;
  anonymizedAs: string;
  issuedAt: string;
  layer1: { tablesAnonymized: string[]; ordersPreserved: number };
  layer2: { bucket: "user-artifacts"; objectsDeleted: number; activityCacheRowsDeleted: number };
  ledgerHeadHash: string;
  disclaimers: string[];
  signatureAlgorithm: "HMAC-SHA256" | "unsigned-demo";
  signature: string;
}

export interface RetentionResult {
  mode: "notice" | "expire";
  noticeSentAt: string | null;
  retentionExpiresAt: string;
  certificate: ErasureCertificate | null;
}

export type BreachScenario = "bulk_export" | "field_scrape" | "unauthorized_scrape";

export interface BreachIncident {
  id: string;
  scenario: BreachScenario;
  rule: string;
  rowsRead: number;
  exposedUserIds: CustomerId[];
  exposedCustomerCount: number;
  exposedFields: PersonalField[];
  severity: "low" | "medium" | "high" | "critical";
  detectedAt: string;
  userAlert: string;
  regulatorDraft: string;
  source: "gemini" | "fallback";
  latencyMs: number;
}
