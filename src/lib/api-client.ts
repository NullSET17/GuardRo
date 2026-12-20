import {
  MANDATORY_DISCLAIMERS,
  type BreachAttackType,
  type BreachIncidentRecord,
  type BreachSeverity,
  type BreachSimulateRequest,
  type BreachSimulateResponse,
  type ConsentAction,
  type ConsentHashLogRecord,
  type ConsentPurposeRecord,
  type ConsentToggleRequest,
  type ConsentToggleResponse,
  type ErasureCertificateRecord,
  type ErasureExecuteRequest,
  type ErasureExecuteResponse,
  type GovernanceGetResponse,
  type GovernanceSnapshot,
  type Layer2Status,
  type MandatoryDisclaimers,
  type MarketingActionRequest,
  type MarketingActionResponse,
  type OrderRecord,
  type QuickOrderRequest,
  type QuickOrderResponse,
  type RetentionSimulateRequest,
  type RetentionSimulateResponse,
  type UserRecord,
} from "@/types/api";

/**
 * Typed fetch boundary for the seven GuardRO routes on `/` and `/incidents`.
 * Transport failures throw {@link ApiClientError}. Messages are static or the server's
 * sanitized `error` string — never stack traces, SQL, or secret values.
 * Stage Demo Fallback stays in the page hooks; this module does not import mock data.
 */

/** Client-side cap. Sits above the server Gemini limit (9000ms) and its deterministic fallback. */
const DEFAULT_TIMEOUT_MS = 9_500;

const FALLBACK_DISCLAIMERS: MandatoryDisclaimers = MANDATORY_DISCLAIMERS;

export interface ApiClientErrorDetails {
  readonly reason?: string;
  readonly disclaimers: MandatoryDisclaimers;
}

export interface ApiClientErrorInit {
  message: string;
  status: number;
  code: string;
  isAborted?: boolean;
  isNetworkError?: boolean;
  isTimeout?: boolean;
  details?: ApiClientErrorDetails;
  ledgerEntry?: ConsentHashLogRecord;
}

/** Distinguishes HTTP failures, offline/DNS errors, caller cancellation, and the client timeout. */
export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly isAborted: boolean;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;
  readonly details?: ApiClientErrorDetails;
  readonly ledgerEntry?: ConsentHashLogRecord;

  constructor(init: ApiClientErrorInit) {
    super(init.message);
    this.name = "ApiClientError";
    this.status = init.status;
    this.code = init.code;
    this.isAborted = init.isAborted ?? false;
    this.isNetworkError = init.isNetworkError ?? false;
    this.isTimeout = init.isTimeout ?? false;
    this.details = init.details;
    this.ledgerEntry = init.ledgerEntry;
  }
}

/** True for a caller-cancelled request. Timeouts and HTTP errors return false so hooks can ignore only superseded calls. */
export function isAbortError(error: unknown): boolean {
  if (error instanceof ApiClientError) return error.isAborted;
  return error instanceof Error && error.name === "AbortError";
}

export interface ApiRequestOptions<TBody> {
  method?: "GET" | "POST";
  body?: TBody;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: HeadersInit;
  /** HTTP statuses whose JSON body is returned instead of thrown. Marketing uses `403`. */
  acceptStatuses?: readonly number[];
}

export interface EndpointCallOptions {
  readonly signal?: AbortSignal;
}

/**
 * `GET` or `POST` a GuardRO route and return the JSON body as `TResponse`.
 * Aborts when `signal` aborts or when `timeoutMs` (default 9500) elapses.
 * The timer is cleared in `finally`.
 */
export async function apiRequest<TResponse, TBody = undefined>(
  url: `/api/${string}`,
  options: ApiRequestOptions<TBody> = {},
): Promise<TResponse> {
  if (options.signal?.aborted) throw abortedError();
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw offlineError();

  const timeoutMs = clampTimeout(options.timeoutMs);
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onCallerAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onCallerAbort);

  try {
    const headers = new Headers(options.headers);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");

    const response = await fetch(url, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      cache: "no-store",
    });

    const body = await readJsonBody(response);
    const accepted = options.acceptStatuses?.includes(response.status) ?? false;
    if (!response.ok && !accepted) throw httpError(response.status, body);

    const parsed = expectEnvelope<TResponse>(body, response.status);
    if (response.ok && isRecord(body) && (body.success !== true || body.data === undefined)) {
      throw httpError(response.status, body);
    }
    return parsed;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    if (options.signal?.aborted) throw abortedError();
    if (timedOut) throw timeoutError();
    if (isAbortError(error)) throw abortedError();
    throw networkError();
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onCallerAbort);
  }
}

/** `GET /api/governance/[userId]` — split-plane snapshot (Layer 1 tables + Layer 2 counts). */
export async function getGovernanceState(userId: string, options?: EndpointCallOptions): Promise<GovernanceGetResponse> {
  const raw = await apiRequest<unknown>(`/api/governance/${encodeURIComponent(userId)}`, {
    method: "GET",
    signal: options?.signal,
  });
  return normalizeEnvelope(raw, (data) => normalizeGovernanceSnapshot(data, userId));
}

/** `POST /api/orders/quick` — Layer 1 `orders` insert and Layer 2 artifact write. */
export async function createQuickOrder(payload: QuickOrderRequest, options?: EndpointCallOptions): Promise<QuickOrderResponse> {
  const raw = await postEnvelope<unknown, QuickOrderRequest>("/api/orders/quick", payload, options);
  return normalizeEnvelope(raw, (data) => normalizeQuickOrderResult(data, payload));
}

/** `POST /api/consent/toggle` — updates `consents` and appends `consent_hash_logs`. */
export async function toggleConsent(payload: ConsentToggleRequest, options?: EndpointCallOptions): Promise<ConsentToggleResponse> {
  const raw = await postEnvelope<unknown, ConsentToggleRequest>("/api/consent/toggle", payload, options);
  return normalizeEnvelope(raw, (data) => normalizeConsentToggleResult(data, payload));
}

/**
 * `POST /api/actions/marketing` — `withGuardRO("marketing_sms")`.
 * Resolves with the allowed `200` body or the preference-gate `403` body (`error` + `data.logEntry`).
 * Normalizes `snake_case` / `ledgerEntry` aliases without swallowing genuine `403` gate responses.
 * A malformed `403` still throws {@link ApiClientError} with `ledgerEntry` when the hash row is present.
 */
export async function sendMarketingAction(
  payload: MarketingActionRequest,
  options?: EndpointCallOptions,
): Promise<MarketingActionResponse> {
  const body = await apiRequest<unknown, MarketingActionRequest>("/api/actions/marketing", {
    method: "POST",
    body: payload,
    signal: options?.signal,
    acceptStatuses: [403],
  });
  const normalized = normalizeMarketingActionResponse(body, payload.userId);
  if (normalized !== null) return normalized;
  const status = isRecord(body) && body.success === true ? 200 : 403;
  throw httpError(status, body);
}

/** Alias for {@link sendMarketingAction} accepting `{ userId, customerName, customerPhone, recipientEmail }`. */
export const testMarketingAction = sendMarketingAction;

/** `POST /api/erasure/execute` — foreign-key-safe 2-layer erasure and signed certificate. */
export async function executeErasure(payload: ErasureExecuteRequest, options?: EndpointCallOptions): Promise<ErasureExecuteResponse> {
  const raw = await postEnvelope<unknown, ErasureExecuteRequest>("/api/erasure/execute", payload, options);
  return normalizeEnvelope(raw, (data) => normalizeErasureResult(data, payload.userId, payload.triggerReason ?? "USER_REQUEST"));
}

/** `POST /api/retention/simulate` — 365-day retention notice, then `RETENTION_EXPIRY` erasure. */
export async function simulateRetention(
  payload: RetentionSimulateRequest,
  options?: EndpointCallOptions,
): Promise<RetentionSimulateResponse> {
  const raw = await postEnvelope<unknown, RetentionSimulateRequest>("/api/retention/simulate", payload, options);
  return normalizeEnvelope(raw, (data) => normalizeRetentionResult(data, payload.userId));
}

/** `POST /api/breach/simulate` — bulk-read anomaly, plain-language alert, and regulator draft. */
export async function simulateBreach(payload: BreachSimulateRequest, options?: EndpointCallOptions): Promise<BreachSimulateResponse> {
  const raw = await postEnvelope<unknown, BreachSimulateRequest>("/api/breach/simulate", payload, options);
  return normalizeEnvelope(raw, (data) => normalizeBreachResult(data, payload.attackType));
}

/** Modes supported by `POST /api/stream` (src/app/api/stream/route.ts). */
export type GovernanceStreamMode = "CONSENT_EXPLAINER" | "ERASURE_PIPELINE" | "BREACH_DRAFT";

/** Exact SSE event payload union emitted by `POST /api/stream` (`data: <JSON>\n\n`). */
export type GovernanceStreamEvent =
  | { readonly type: "step"; readonly step: 1 | 2; readonly label: string; readonly timestamp: string }
  | { readonly type: "token"; readonly text: string }
  | { readonly type: "done"; readonly latencyMs: number; readonly guidanceNotice: string; readonly scopeNotice: string };

export interface GovernanceStreamHandlers {
  readonly onEvent: (event: GovernanceStreamEvent) => void;
  readonly onError?: (error: Error) => void;
  readonly onComplete?: () => void;
}

export interface GovernanceStreamOptions extends EndpointCallOptions {
  readonly mode?: GovernanceStreamMode;
  readonly language?: "en" | "hi";
  readonly contextSummary?: string;
}

/**
 * Subscribes to the existing `POST /api/stream` Server-Sent Events (`text/event-stream`) endpoint.
 * Framing matched to `src/app/api/stream/route.ts`: `data: <JSON>\n\n` with `step` / `token` / `done` events.
 * Buffers incomplete chunks across reads, ignores blank lines and `:` keep-alive comments,
 * cancels/releases the reader lock in `finally`, and silently ignores caller aborts.
 */
export async function subscribeToGovernanceStream(
  userId: string,
  handlers: GovernanceStreamHandlers,
  options?: GovernanceStreamOptions,
): Promise<void> {
  if (options?.signal?.aborted) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const err = offlineError();
    if (handlers.onError) {
      handlers.onError(err);
      return;
    }
    throw err;
  }

  const controller = new AbortController();
  const onCallerAbort = () => controller.abort();
  options?.signal?.addEventListener("abort", onCallerAbort, { once: true });

  const trimmedContext = options?.contextSummary?.slice(0, 10_000);
  const requestBody: {
    mode: GovernanceStreamMode;
    userId: string;
    language: "en" | "hi";
    contextSummary?: string;
  } = {
    mode: options?.mode ?? "CONSENT_EXPLAINER",
    userId,
    language: options?.language ?? "en",
  };
  if (trimmedContext !== undefined && trimmedContext.length > 0) {
    requestBody.contextSummary = trimmedContext;
  }

  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let streamFinished = false;

  try {
    const response = await fetch("/api/stream", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const body = await readJsonBody(response);
      throw httpError(response.status, body);
    }

    if (!response.body) {
      throw new ApiClientError({
        message: "Stream response body is missing.",
        status: response.status,
        code: "MISSING_STREAM_BODY",
        details: withDisclaimers(),
      });
    }

    reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    const handleSseLine = (rawLine: string): void => {
      const line = rawLine.trim();
      if (line.length === 0 || line.startsWith(":")) return;
      if (!line.startsWith("data:")) return;

      const payload = line.slice(5).trim();
      if (payload.length === 0 || payload === "[DONE]") return;

      const parsed = parseJsonValue(payload);
      const event = parseGovernanceStreamEvent(parsed);
      if (event !== null) {
        handlers.onEvent(event);
      }
    };

    while (!controller.signal.aborted) {
      const { done, value } = await reader.read();
      if (done) {
        streamFinished = true;
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (controller.signal.aborted) break;
        handleSseLine(line);
      }
    }

    if (streamFinished && !controller.signal.aborted) {
      buffer += decoder.decode();
      if (buffer.length > 0) {
        for (const line of buffer.split(/\r?\n/)) {
          if (controller.signal.aborted) break;
          handleSseLine(line);
        }
      }
      handlers.onComplete?.();
    }
  } catch (error) {
    if (options?.signal?.aborted || isAbortError(error)) return;
    const normalized = error instanceof ApiClientError ? error : networkError();
    if (handlers.onError) {
      handlers.onError(normalized);
      return;
    }
    throw normalized;
  } finally {
    options?.signal?.removeEventListener("abort", onCallerAbort);
    if (reader !== null) {
      try {
        if (!streamFinished) await reader.cancel();
      } catch {
        // Ignore reader cancellation failures during teardown.
      }
      try {
        reader.releaseLock();
      } catch {
        // Ignore lock release failures if already released.
      }
    }
  }
}

function postEnvelope<TResponse, TBody>(
  url: `/api/${string}`,
  body: TBody,
  options?: EndpointCallOptions,
): Promise<TResponse> {
  return apiRequest<TResponse, TBody>(url, { method: "POST", body, signal: options?.signal });
}

function clampTimeout(timeoutMs: number | undefined): number {
  if (timeoutMs === undefined || !Number.isFinite(timeoutMs)) return DEFAULT_TIMEOUT_MS;
  return Math.min(Math.max(timeoutMs, 1), DEFAULT_TIMEOUT_MS);
}

function withDisclaimers(reason?: string): ApiClientErrorDetails {
  return reason === undefined ? { disclaimers: FALLBACK_DISCLAIMERS } : { reason, disclaimers: FALLBACK_DISCLAIMERS };
}

function abortedError(): ApiClientError {
  return new ApiClientError({
    message: "Request cancelled.",
    status: 0,
    code: "ABORTED",
    isAborted: true,
    details: withDisclaimers(),
  });
}

function timeoutError(): ApiClientError {
  return new ApiClientError({
    message: "Request timed out. Please retry.",
    status: 0,
    code: "TIMEOUT",
    isTimeout: true,
    details: withDisclaimers(),
  });
}

function networkError(): ApiClientError {
  return new ApiClientError({
    message: "Network error.",
    status: 0,
    code: "NETWORK",
    isNetworkError: true,
    details: withDisclaimers(),
  });
}

function offlineError(): ApiClientError {
  return new ApiClientError({
    message: "You appear to be offline.",
    status: 0,
    code: "OFFLINE",
    isNetworkError: true,
    details: withDisclaimers(),
  });
}

function httpError(status: number, body: unknown): ApiClientError {
  const reason = readReason(body);
  return new ApiClientError({
    message: reason ?? "Request failed.",
    status,
    code: `HTTP_${status}`,
    details: withDisclaimers(reason),
    ledgerEntry: readLedgerFromBody(body),
  });
}

function expectEnvelope<TResponse>(body: unknown, status: number): TResponse {
  if (!isRecord(body) || typeof body.success !== "boolean") {
    throw new ApiClientError({
      message: "Unexpected response.",
      status,
      code: "INVALID_RESPONSE",
      details: withDisclaimers(),
      ledgerEntry: readLedgerFromBody(body),
    });
  }
  if ("error" in body && body.error !== undefined && typeof body.error !== "string") {
    throw new ApiClientError({
      message: "Unexpected response.",
      status,
      code: "INVALID_RESPONSE",
      details: withDisclaimers(),
    });
  }
  return body as TResponse;
}

async function readJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim() === "") return null;
  return parseJsonValue(text);
}

function parseJsonValue(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function readReason(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  if (typeof body.reason === "string") return sanitizePublicText(body.reason);
  if (typeof body.error === "string") return sanitizePublicText(body.error);
  return undefined;
}

function readLedgerFromBody(body: unknown): ConsentHashLogRecord | undefined {
  if (!isRecord(body) || !isRecord(body.data)) return undefined;
  return readLedgerEntry(body.data.logEntry ?? body.data.ledgerEntry ?? body.data.log_entry);
}

function readLedgerEntry(value: unknown, fallbackUserId?: string): ConsentHashLogRecord | undefined {
  if (!isRecord(value)) return undefined;
  const rawId = value.id;
  const id = typeof rawId === "string" ? rawId : typeof rawId === "number" && Number.isFinite(rawId) ? String(rawId) : undefined;
  const userId = readString(value.userId) ?? readString(value.user_id) ?? fallbackUserId;
  const purposeCode = readString(value.purposeCode) ?? readString(value.purpose_code) ?? readString(value.purpose);
  const action = value.action ?? value.eventType ?? value.event_type;
  const previousHash = readString(value.previousHash) ?? readString(value.previous_hash);
  const currentHash = readString(value.currentHash) ?? readString(value.current_hash);
  const createdAt =
    readString(value.createdAt) ?? readString(value.created_at) ?? readString(value.hashedAt) ?? readString(value.hashed_at);
  if (
    id === undefined ||
    userId === undefined ||
    purposeCode === undefined ||
    !isConsentAction(action) ||
    previousHash === undefined ||
    currentHash === undefined ||
    createdAt === undefined
  ) {
    return undefined;
  }
  return { id, userId, purposeCode, action, previousHash, currentHash, createdAt };
}

function normalizeMarketingActionResponse(value: unknown, fallbackUserId: string): MarketingActionResponse | null {
  if (!isRecord(value) || typeof value.success !== "boolean" || !isRecord(value.data)) return null;
  if (value.success === true) {
    const recipientPhone = readString(value.data.recipientPhone) ?? readString(value.data.recipient_phone);
    if (value.data.sent === true && recipientPhone !== undefined) {
      return {
        success: true,
        data: {
          sent: true,
          recipientPhone,
          channel: readString(value.data.channel),
          emailSent: typeof value.data.emailSent === "boolean" ? value.data.emailSent : undefined,
          telegramSent: typeof value.data.telegramSent === "boolean" ? value.data.telegramSent : undefined,
          recipientEmail: readNullableString(value.data.recipientEmail),
        },
      };
    }
    return null;
  }
  const errorText = readReason(value) ?? readString(value.error);
  const logEntry = readLedgerEntry(value.data.logEntry ?? value.data.ledgerEntry ?? value.data.log_entry, fallbackUserId);
  if (value.data.blocked === true && errorText !== undefined && logEntry !== undefined) {
    return { success: false, error: errorText, data: { blocked: true, logEntry } };
  }
  return null;
}

function normalizeEnvelope<T>(
  raw: unknown,
  normalizer: (data: unknown) => T | null,
): { success: boolean; data?: T; error?: string } {
  if (!isRecord(raw) || typeof raw.success !== "boolean") {
    return { success: false, error: "Unexpected response." };
  }
  if (!raw.success) {
    return { success: false, error: readReason(raw) ?? "Request failed." };
  }
  const normalized = normalizer(raw.data);
  if (normalized === null) {
    return { success: false, error: "Unexpected response." };
  }
  return { success: true, data: normalized };
}

function normalizeUserRecord(value: unknown, fallbackUserId: string): UserRecord {
  const row = isRecord(value) ? value : {};
  const id = readString(row.id) ?? readString(row.user_id) ?? fallbackUserId;
  return {
    id,
    fullName: readNullableString(row.fullName ?? row.full_name ?? row.displayName),
    email: readNullableString(row.email ?? row.maskedEmail),
    phone: readNullableString(row.phone ?? row.maskedPhone),
    address: readNullableString(row.address),
    retentionExpiresAt: readString(row.retentionExpiresAt) ?? readString(row.retention_expires_at) ?? "",
    erasedAt: readNullableString(row.erasedAt ?? row.erased_at),
    createdAt: readString(row.createdAt) ?? readString(row.created_at) ?? "",
  };
}

function normalizeOrderRecord(value: unknown, fallbackUserId: string): OrderRecord | null {
  if (!isRecord(value)) return null;
  const rawId = value.id;
  const id = typeof rawId === "string" ? rawId : typeof rawId === "number" && Number.isFinite(rawId) ? String(rawId) : "";
  const orderCode = readString(value.orderCode) ?? readString(value.order_code) ?? readString(value.orderNumber) ?? id;
  const productTitle = readString(value.productTitle) ?? readString(value.product_title) ?? readString(value.productName) ?? "";
  const amountInr = readNonNegativeInt(value.amountInr ?? value.amount_inr, 0);
  const createdAt = readString(value.createdAt) ?? readString(value.created_at) ?? "";
  if (!id && !orderCode) return null;
  return {
    id: id || orderCode,
    orderCode,
    userId: readString(value.userId) ?? readString(value.user_id) ?? fallbackUserId,
    productTitle,
    amountInr,
    createdAt,
  };
}

function normalizeConsentPurposeRecord(value: unknown, fallbackUserId: string): ConsentPurposeRecord | null {
  if (!isRecord(value)) return null;
  const purposeCode = readString(value.purposeCode) ?? readString(value.purpose_code) ?? readString(value.purpose);
  if (!purposeCode) return null;
  return {
    id: readString(value.id) ?? `${fallbackUserId}:${purposeCode}`,
    userId: readString(value.userId) ?? readString(value.user_id) ?? fallbackUserId,
    fieldKey: readString(value.fieldKey) ?? readString(value.field_key) ?? "",
    purposeCode,
    plainTitle: readString(value.plainTitle) ?? readString(value.plain_title) ?? purposeCode,
    plainDescription: readString(value.plainDescription) ?? readString(value.plain_description) ?? "",
    hindiSummary: readString(value.hindiSummary) ?? readString(value.hindi_summary) ?? "",
    granted: readBoolean(value.granted, false),
    updatedAt: readString(value.updatedAt) ?? readString(value.updated_at) ?? "",
  };
}

function normalizeLayer2Status(value: unknown): Layer2Status {
  const row = isRecord(value) ? value : {};
  return {
    storageFilesCount: readNonNegativeInt(
      row.storageFilesCount ?? row.storage_files_count ?? row.storageObjectCount,
      0,
    ),
    cacheRowsCount: readNonNegativeInt(
      row.cacheRowsCount ?? row.cache_rows_count ?? row.activityCacheRows,
      0,
    ),
  };
}

function normalizeErasureCertificate(
  value: unknown,
  fallbackUserId: string,
  fallbackTriggerReason: string,
): ErasureCertificateRecord | null {
  if (!isRecord(value)) return null;
  const layers = isRecord(value.layersCleared)
    ? value.layersCleared
    : isRecord(value.layers_cleared)
      ? value.layers_cleared
      : {};
  const l1 = isRecord(layers.layer1Postgres)
    ? layers.layer1Postgres
    : isRecord(layers.layer1_postgres)
      ? layers.layer1_postgres
      : {};
  const l2s = isRecord(layers.layer2Storage)
    ? layers.layer2Storage
    : isRecord(layers.layer2_storage)
      ? layers.layer2_storage
      : {};
  const l2c = isRecord(layers.layer2Cache)
    ? layers.layer2Cache
    : isRecord(layers.layer2_cache)
      ? layers.layer2_cache
      : {};

  const numericSuffix = fallbackUserId.replace(/^user_/, "") || "000";
  const certificateCode =
    readString(value.certificateCode) ?? readString(value.certificate_code) ?? readString(value.certificateId) ?? "";
  const id = readString(value.id) ?? certificateCode;
  if (!id && !certificateCode) return null;

  const rawScope = readString(value.scopeLimitationNotice) ?? readString(value.scope_limitation_notice);
  return {
    id: id || certificateCode,
    certificateCode: certificateCode || id,
    userId: readString(value.userId) ?? readString(value.user_id) ?? fallbackUserId,
    triggerReason: readString(value.triggerReason) ?? readString(value.trigger_reason) ?? fallbackTriggerReason,
    layersCleared: {
      layer1Postgres: {
        table: "users",
        anonymizedFullName:
          readString(l1.anonymizedFullName) ??
          readString(l1.anonymized_full_name) ??
          readString(value.anonymizedId) ??
          `ANONYMIZED_${numericSuffix}`,
        piiColumnsNulled: readStringArray(l1.piiColumnsNulled ?? l1.pii_columns_nulled),
      },
      layer2Storage: {
        bucket: "user-artifacts",
        storageFilesDeleted: readNonNegativeInt(
          l2s.storageFilesDeleted ?? l2s.storage_files_deleted ?? l2s.objectsDeleted,
          0,
        ),
      },
      layer2Cache: {
        table: "activity_cache",
        cacheRowsDeleted: readNonNegativeInt(
          l2c.cacheRowsDeleted ?? l2c.cache_rows_deleted ?? l2c.activityCacheRowsDeleted,
          0,
        ),
      },
    },
    retainedOrdersCount: readNonNegativeInt(
      value.retainedOrdersCount ?? value.retained_orders_count ?? value.preservedOrdersCount,
      0,
    ),
    signatureHash: readString(value.signatureHash) ?? readString(value.signature_hash) ?? readString(value.signature) ?? "",
    scopeLimitationNotice:
      rawScope !== undefined && rawScope.includes(MANDATORY_DISCLAIMERS.thirdPartyScope)
        ? rawScope
        : MANDATORY_DISCLAIMERS.thirdPartyScope,
    createdAt: readString(value.createdAt) ?? readString(value.created_at) ?? readString(value.issuedAt) ?? "",
  };
}

function normalizeBreachIncident(value: unknown, fallbackAttackType?: BreachAttackType): BreachIncidentRecord | null {
  if (!isRecord(value)) return null;
  const blast = isRecord(value.blastRadius) ? value.blastRadius : isRecord(value.blast_radius) ? value.blast_radius : {};
  const incidentCode =
    readString(value.incidentCode) ?? readString(value.incident_code) ?? readString(value.incidentId) ?? "";
  const id = readString(value.id) ?? incidentCode;
  if (!id && !incidentCode) return null;

  const anomalyType =
    readString(value.anomalyType) ??
    readString(value.anomaly_type) ??
    readString(value.scenario) ??
    fallbackAttackType ??
    "BULK_USER_EXPORT";

  const rawSeverity = readString(value.severity)?.toUpperCase();
  const severity: BreachSeverity = isBreachSeverity(rawSeverity)
    ? rawSeverity
    : anomalyType === "UNAUTHORIZED_FIELD_SCRAPE"
      ? "HIGH"
      : "CRITICAL";

  const exposedFields = readStringArray(
    value.exposedFields ?? value.exposed_fields ?? blast.exposedFields ?? blast.exposed_fields,
  );
  const rawUserAlert =
    readString(value.userPlainAlert) ??
    readString(value.user_plain_alert) ??
    readString(value.userSupportAlert) ??
    readString(value.userAlert) ??
    "";
  const rawRegulatorDraft =
    readString(value.regulatorReportDraft) ??
    readString(value.regulator_report_draft) ??
    readString(value.regulatorDraft) ??
    "";

  return {
    id: id || incidentCode,
    incidentCode: incidentCode || id,
    severity,
    anomalyType,
    exposedUsersCount: readNonNegativeInt(
      value.exposedUsersCount ??
        value.exposed_users_count ??
        value.exposedCustomerCount ??
        blast.exposedCount ??
        blast.exposedUsersCount,
      0,
    ),
    exposedFields,
    userPlainAlert: rawUserAlert || MANDATORY_DISCLAIMERS.guidanceOnly,
    regulatorReportDraft:
      rawRegulatorDraft ||
      `${MANDATORY_DISCLAIMERS.guidanceDraftStamp}\n${MANDATORY_DISCLAIMERS.thirdPartyScope}\n${MANDATORY_DISCLAIMERS.guidanceOnly}`,
    createdAt: readString(value.createdAt) ?? readString(value.created_at) ?? readString(value.detectedAt) ?? "",
  };
}

function normalizeGovernanceSnapshot(value: unknown, fallbackUserId: string): GovernanceSnapshot | null {
  if (!isRecord(value)) return null;
  const rawPurposes = Array.isArray(value.purposes)
    ? value.purposes
    : Array.isArray(value.consents)
      ? value.consents
      : [];
  const rawLogs = Array.isArray(value.hashLogs)
    ? value.hashLogs
    : Array.isArray(value.hashLedger)
      ? value.hashLedger
      : Array.isArray(value.consent_hash_logs)
        ? value.consent_hash_logs
        : Array.isArray(value.ledger)
          ? value.ledger
          : [];
  const rawOrders = Array.isArray(value.orders) ? value.orders : [];
  const rawCerts = Array.isArray(value.certificates)
    ? value.certificates
    : isRecord(value.erasureCertificate)
      ? [value.erasureCertificate]
      : [];
  const rawIncidents = Array.isArray(value.incidents) ? value.incidents : [];

  const purposes: ConsentPurposeRecord[] = [];
  for (const item of rawPurposes) {
    const normalized = normalizeConsentPurposeRecord(item, fallbackUserId);
    if (normalized !== null) purposes.push(normalized);
  }

  const hashLogs: ConsentHashLogRecord[] = [];
  for (const item of rawLogs) {
    const normalized = readLedgerEntry(item, fallbackUserId);
    if (normalized !== undefined) hashLogs.push(normalized);
  }

  const orders: OrderRecord[] = [];
  for (const item of rawOrders) {
    const normalized = normalizeOrderRecord(item, fallbackUserId);
    if (normalized !== null) orders.push(normalized);
  }

  const certificates: ErasureCertificateRecord[] = [];
  for (const item of rawCerts) {
    const normalized = normalizeErasureCertificate(item, fallbackUserId, "USER_REQUEST");
    if (normalized !== null) certificates.push(normalized);
  }

  const incidents: BreachIncidentRecord[] = [];
  for (const item of rawIncidents) {
    const normalized = normalizeBreachIncident(item);
    if (normalized !== null) incidents.push(normalized);
  }

  return {
    user: normalizeUserRecord(value.user, fallbackUserId),
    purposes,
    hashLogs,
    chainVerified: readBoolean(value.chainVerified ?? value.chainValid ?? value.chain_verified, false),
    orders,
    layer2Status: normalizeLayer2Status(value.layer2Status ?? value.layer2_status),
    certificates,
    incidents,
    latencyMs: readNonNegativeInt(value.latencyMs ?? value.latency_ms, 0),
  };
}

function normalizeQuickOrderResult(
  value: unknown,
  payload: QuickOrderRequest,
): { order: OrderRecord; layer2Status: Layer2Status } | null {
  if (!isRecord(value)) return null;
  const order = normalizeOrderRecord(value.order, payload.userId);
  if (order === null) return null;
  return {
    order,
    layer2Status: normalizeLayer2Status(value.layer2Status ?? value.layer2_status),
  };
}

function normalizeConsentToggleResult(
  value: unknown,
  payload: ConsentToggleRequest,
): { purpose: ConsentPurposeRecord; logEntry: ConsentHashLogRecord } | null {
  if (!isRecord(value)) return null;
  const purpose = normalizeConsentPurposeRecord(value.purpose ?? value.consent, payload.userId);
  const logEntry = readLedgerEntry(value.logEntry ?? value.ledgerEntry ?? value.log_entry, payload.userId);
  if (purpose === null || logEntry === undefined) return null;
  return { purpose, logEntry };
}

function normalizeErasureResult(
  value: unknown,
  fallbackUserId: string,
  fallbackTriggerReason: string,
): { certificate: ErasureCertificateRecord; retainedOrdersCount: number } | null {
  if (!isRecord(value)) return null;
  const certificate = normalizeErasureCertificate(
    value.certificate ?? value.erasureCertificate,
    fallbackUserId,
    fallbackTriggerReason,
  );
  if (certificate === null) return null;
  const retainedOrdersCount = readNonNegativeInt(
    value.retainedOrdersCount ?? value.retained_orders_count ?? value.preservedOrdersCount,
    certificate.retainedOrdersCount,
  );
  return { certificate, retainedOrdersCount };
}

function normalizeRetentionResult(
  value: unknown,
  fallbackUserId: string,
): { advanceNotice: string; certificate: ErasureCertificateRecord; retainedOrdersCount: number } | null {
  if (!isRecord(value)) return null;
  const erasure = normalizeErasureResult(value, fallbackUserId, "RETENTION_EXPIRY");
  if (erasure === null) return null;
  return {
    advanceNotice:
      readString(value.advanceNotice) ??
      readString(value.advance_notice) ??
      `Advance Retention Notice (365-Day Policy): ${fallbackUserId}. ${MANDATORY_DISCLAIMERS.guidanceOnly}`,
    certificate: erasure.certificate,
    retainedOrdersCount: erasure.retainedOrdersCount,
  };
}

function normalizeBreachResult(
  value: unknown,
  fallbackAttackType: BreachAttackType,
): { incident: BreachIncidentRecord; emailSent?: boolean; recipientEmail?: string | null } | null {
  if (!isRecord(value)) return null;
  const incident = normalizeBreachIncident(value.incident ?? value, fallbackAttackType);
  if (incident === null) return null;
  return {
    incident,
    emailSent: typeof value.emailSent === "boolean" ? value.emailSent : undefined,
    recipientEmail: readNullableString(value.recipientEmail),
  };
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function readNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readNonNegativeInt(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return fallback;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const item of value) {
    if (typeof item === "string") items.push(item);
  }
  return items;
}

function isBreachSeverity(value: unknown): value is BreachSeverity {
  return value === "HIGH" || value === "CRITICAL";
}

function isConsentAction(value: unknown): value is ConsentAction {
  return value === "GRANTED" || value === "WITHDRAWN" || value === "BLOCKED_ACTION";
}

function sanitizePublicText(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 500) return undefined;
  if (trimmed.includes("\n") || trimmed.includes("\\") || trimmed.includes("node_modules")) return undefined;
  return trimmed;
}

function parseGovernanceStreamEvent(value: unknown): GovernanceStreamEvent | null {
  if (!isRecord(value) || typeof value.type !== "string") return null;

  if (value.type === "step") {
    if ((value.step !== 1 && value.step !== 2) || typeof value.label !== "string" || typeof value.timestamp !== "string") {
      return null;
    }
    return { type: "step", step: value.step, label: value.label, timestamp: value.timestamp };
  }

  if (value.type === "token") {
    if (typeof value.text !== "string") return null;
    return { type: "token", text: value.text };
  }

  if (value.type === "done") {
    if (
      typeof value.latencyMs !== "number" ||
      !Number.isFinite(value.latencyMs) ||
      typeof value.guidanceNotice !== "string" ||
      typeof value.scopeNotice !== "string"
    ) {
      return null;
    }
    return {
      type: "done",
      latencyMs: value.latencyMs,
      guidanceNotice: value.guidanceNotice,
      scopeNotice: value.scopeNotice,
    };
  }

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

