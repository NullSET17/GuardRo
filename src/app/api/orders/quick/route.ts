import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  emitDataUsageReceipt,
  getDemoStore,
  type GovernanceOrderRecord,
  type Layer2Status,
} from "@/lib/guardro-middleware";
import { checkRateLimit } from "@/lib/rate-limit";
import { fail, getClientIp, logServerError, ok, readJsonBody } from "@/lib/server/security";
import { getSupabaseAdmin, STORAGE_BUCKET } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/orders/quick
 * Inserts a NammaCart quick order into Layer 1 (`orders`) and records click/invoice
 * artifacts in Layer 2 (`activity_cache` + `user-artifacts` bucket).
 */

const QuickOrderSchema = z
  .object({
    userId: z.string().trim().min(1).max(64),
    productId: z.string().trim().min(1).max(64),
    productTitle: z.string().trim().min(1).max(200),
    amountInr: z.number().int().positive().max(1_000_000),
    recipientEmail: z.string().trim().email().optional().or(z.literal("")),
  })
  .strict();

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, 15, 60_000);
  if (!rl.allowed) {
    return fail(429, "Rate limit exceeded. Try again shortly.", {
      "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)),
    });
  }

  const parsed = QuickOrderSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return fail(400, "Invalid quick order payload.");
  }

  const { userId, productId, productTitle, amountInr, recipientEmail } = parsed.data;
  const orderCode = `#SB-${String(Math.floor(1000 + Math.random() * 9000))}`;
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
        logServerError("orders-quick:user-read", userErr);
        return fail(500, "Internal error.");
      }
      if (!userRow) return fail(404, "Customer not found.");
      if (userRow.erased_at !== null) return fail(409, "Customer data already erased.");

      const { data: insertedOrder, error: orderErr } = await db
        .from("orders")
        .insert({
          order_code: orderCode,
          user_id: userId,
          product_title: productTitle,
          amount_inr: amountInr,
        })
        .select("id, order_code, user_id, product_title, amount_inr, created_at")
        .single();

      if (orderErr || !insertedOrder) {
        logServerError("orders-quick:order-insert", orderErr ?? "empty row");
        return fail(500, "Internal error.");
      }

      const artifactPath = `${userId}/session-analytics.json`;
      const artifactBytes = Buffer.from(
        JSON.stringify({
          userId,
          lastEvent: "QUICK_ORDER_PLACED",
          orderCode,
          productId,
          productTitle,
          amountInr,
          updatedAt: nowIso,
        }),
        "utf8",
      );

      await Promise.all([
        db.from("activity_cache").insert({
          user_id: userId,
          event_type: "ORDER_PLACED",
          payload: { orderCode, productId, productTitle, amountInr, storageLayer: "LAYER_2_CACHE" },
        }),
        db.storage.from(STORAGE_BUCKET).upload(artifactPath, artifactBytes, {
          contentType: "application/json",
          upsert: true,
        }),
      ]);

      const [{ count: cacheRowsCount }, { data: storageList }] = await Promise.all([
        db.from("activity_cache").select("id", { count: "exact", head: true }).eq("user_id", userId),
        db.storage.from(STORAGE_BUCKET).list(userId, { limit: 100 }),
      ]);

      const order: GovernanceOrderRecord = {
        id: String(insertedOrder.id),
        orderCode: String(insertedOrder.order_code),
        userId: String(insertedOrder.user_id),
        productTitle: String(insertedOrder.product_title),
        amountInr: Number(insertedOrder.amount_inr),
        createdAt: String(insertedOrder.created_at),
      };

      const layer2Status: Layer2Status = {
        storageFilesCount: storageList?.length ?? 0,
        cacheRowsCount: cacheRowsCount ?? 0,
      };

      const dataUsageReceipt = await emitDataUsageReceipt({
        userId,
        purposeCode: "order_fulfillment",
        purposeLabel: "Order Fulfillment & Invoice Delivery",
        fieldsAccessed: ["full_name", "email", "address"],
        recipientEmail: recipientEmail?.trim() || undefined,
      });

      return ok({ order, layer2Status, dataUsageReceipt });
    }

    // Offline / unconfigured Supabase fallback demo store
    const store = getDemoStore();
    const user = store.users.get(userId);
    if (!user) return fail(404, "Customer not found.");
    if (user.erasedAt) return fail(409, "Customer data already erased.");

    const order: GovernanceOrderRecord = {
      id: randomUUID(),
      orderCode,
      userId,
      productTitle,
      amountInr,
      createdAt: nowIso,
    };
    store.orders.unshift(order);

    const existingObjects = store.storageObjects.get(userId) ?? [];
    const artifactPath = `${userId}/session-analytics.json`;
    if (!existingObjects.includes(artifactPath)) {
      existingObjects.push(artifactPath);
      store.storageObjects.set(userId, existingObjects);
    }

    store.activityCache.push({
      id: randomUUID(),
      userId,
      eventType: "ORDER_PLACED",
      payload: { orderCode, productId, productTitle, amountInr, storageLayer: "LAYER_2_CACHE" },
      createdAt: nowIso,
    });

    const layer2Status: Layer2Status = {
      storageFilesCount: existingObjects.length,
      cacheRowsCount: store.activityCache.filter((row) => row.userId === userId).length,
    };

    const dataUsageReceipt = await emitDataUsageReceipt({
      userId,
      purposeCode: "order_fulfillment",
      purposeLabel: "Order Fulfillment & Invoice Delivery",
      fieldsAccessed: ["full_name", "email", "address"],
      recipientEmail: recipientEmail?.trim() || undefined,
    });

    return ok({ order, layer2Status, dataUsageReceipt });
  } catch (err) {
    logServerError("orders-quick", err);
    return fail(500, "Internal error.");
  }
}

