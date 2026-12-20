import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok } from "@/lib/server/security";
import { getSupabaseAdmin, STORAGE_BUCKET } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/upload
 * Hardened file-upload & Layer-2 storage ingestion route (`user-artifacts` bucket + `activity_cache`).
 * Enforces IP rate limiting, pre-buffer Content-Length / size / MIME checks BEFORE arrayBuffer(),
 * filename sanitization, lightweight PII category scanning for text/plain, and sanitized ApiResponse.
 */

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const ALLOWED_MIME_TYPES = ["application/pdf", "image/png", "image/jpeg", "text/plain"] as const;
const GUIDANCE_NOTICE = "Guidance tool only — does not certify legal compliance.";

const UserIdSchema = z.string().trim().min(1).max(64).default("user_402");

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_PATTERN = /(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}\b/;
const ADDRESS_PATTERN = /\b(?:cross|road|lane|street|marg|nagar|pin(?:code)?\s*[:=-]?\s*\d{6}|address\s*:)\b/i;

function sanitizeFileName(rawName: string): string {
  const cleaned = (rawName || "artifact").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return cleaned.length > 0 ? cleaned : "artifact";
}

/**
 * Scans plain-text uploads for PII *categories* only (never echoes raw PII values).
 */
function scanTextPiiCategories(text: string): string[] {
  const categories: string[] = [];
  if (EMAIL_PATTERN.test(text)) categories.push("email");
  if (PHONE_PATTERN.test(text)) categories.push("phone");
  if (ADDRESS_PATTERN.test(text)) categories.push("address");
  return categories;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, 15, 60_000);
  if (!rl.allowed) {
    return fail(429, "Rate limit exceeded. Try again shortly.", {
      "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
    });
  }

  // Pre-buffer Content-Length guard before reading multipart body into memory.
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_FILE_BYTES + MAX_MULTIPART_OVERHEAD_BYTES) {
      return fail(413, "File exceeds 4MB maximum size limit.");
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return fail(400, "Invalid multipart form upload.");
  }

  const rawUserId = formData.get("userId");
  const normalizedUserId = typeof rawUserId === "string" && rawUserId.trim().length > 0 ? rawUserId : undefined;
  const userIdParsed = UserIdSchema.safeParse(normalizedUserId);
  if (!userIdParsed.success) {
    return fail(400, "Invalid userId.");
  }
  const userId = userIdParsed.data;

  // Inspect File metadata strictly BEFORE calling file.arrayBuffer().
  const entry = formData.get("file");
  if (!(entry instanceof File)) {
    return fail(400, "No file provided.");
  }
  if (entry.size > MAX_FILE_BYTES) {
    return fail(413, "File exceeds 4MB maximum size limit.");
  }
  const mimeType = entry.type.trim().toLowerCase();
  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return fail(415, "Unsupported file type. Allowed: PDF, PNG, JPG, TXT.");
  }

  try {
    const buffer = Buffer.from(await entry.arrayBuffer());
    if (buffer.byteLength > MAX_FILE_BYTES) {
      return fail(413, "File exceeds 4MB maximum size limit.");
    }

    const safeName = sanitizeFileName(entry.name);
    const storagePath = `${userId}/${Date.now()}-${safeName}`;
    const detectedPiiCategories =
      mimeType === "text/plain" ? scanTextPiiCategories(buffer.toString("utf8")) : [];

    let persisted = false;
    const db = getSupabaseAdmin();

    if (db) {
      const { error: uploadError } = await db.storage.from(STORAGE_BUCKET).upload(storagePath, buffer, {
        contentType: mimeType,
        upsert: false,
      });

      if (uploadError) {
        logServerError("upload:storage", uploadError);
      } else {
        const { error: cacheError } = await db.from("activity_cache").insert({
          user_id: userId,
          event_type: "ARTIFACT_UPLOADED",
          payload: {
            fileName: safeName,
            mimeType,
            sizeBytes: entry.size,
            storageLayer: "LAYER_2_STORAGE",
            storagePath,
            detectedPiiCategories,
          },
        });

        if (cacheError) {
          logServerError("upload:activity-cache", cacheError);
        } else {
          persisted = true;
        }
      }
    }

    return ok({
      fileName: safeName,
      mimeType,
      sizeBytes: entry.size,
      storageLayer: "LAYER_2_STORAGE",
      storagePath,
      userId,
      detectedPiiCategories,
      persisted,
      guidanceNotice: GUIDANCE_NOTICE,
    });
  } catch (err) {
    logServerError("upload:handler", err);
    return fail(500, "Internal error.");
  }
}

