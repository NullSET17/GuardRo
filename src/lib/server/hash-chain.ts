import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * OWNER: Person A. Per-user append-only SHA-256 hash chain.
 *
 * current_hash = SHA256( previous_hash | user_id | event_type | purpose | payload_text | hashed_at )
 * Genesis previous_hash = 64 x "0". Contract documented in ARCHITECTURE.md §5.
 */

export const GENESIS_HASH = "0".repeat(64);

export interface HashableEntry {
  userId: string;
  eventType: string;
  purpose: string | null;
  payloadText: string;
  hashedAt: string;
  previousHash: string;
  currentHash: string;
}

/** Deterministic JSON (sorted keys) so payload_text is reproducible. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(",")}}`;
}

export function computeEntryHash(entry: Omit<HashableEntry, "currentHash">): string {
  const material = [
    entry.previousHash,
    entry.userId,
    entry.eventType,
    entry.purpose ?? "-",
    entry.payloadText,
    entry.hashedAt,
  ].join("|");
  return createHash("sha256").update(material, "utf8").digest("hex");
}

/** Verifies ordered (oldest → newest) entries. Returns index of first broken link, or -1 if valid. */
export function verifyChain(entries: readonly HashableEntry[]): { valid: boolean; brokenAt: number } {
  let expectedPrev = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e || e.previousHash !== expectedPrev || computeEntryHash(e) !== e.currentHash) {
      return { valid: false, brokenAt: i };
    }
    expectedPrev = e.currentHash;
  }
  return { valid: true, brokenAt: -1 };
}

/** HMAC-SHA256 signature for Erasure Certificates. */
export function signCertificate(canonicalPayload: string): { algorithm: "HMAC-SHA256" | "unsigned-demo"; signature: string } {
  const secret = process.env.GUARDRO_SIGNING_SECRET?.trim();
  if (!secret) {
    return { algorithm: "unsigned-demo", signature: createHash("sha256").update(canonicalPayload).digest("hex") };
  }
  return { algorithm: "HMAC-SHA256", signature: createHmac("sha256", secret).update(canonicalPayload).digest("hex") };
}

export function verifyCertificateSignature(canonicalPayload: string, signature: string): boolean {
  const expected = signCertificate(canonicalPayload).signature;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

