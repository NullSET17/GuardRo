import "server-only";

import { z } from "zod";

/** OWNER: Person A. zod request schemas — 1:1 with ARCHITECTURE.md §4. */

export const customerIdSchema = z.enum(["user_402", "user_108", "user_315"]);
export const purposeSchema = z.enum(["promotional_sms", "order_delivery", "click_analytics"]);
export const skuSchema = z.enum(["SB-COFFEE-499", "SB-KURTA-1299", "SB-DIYA-799"]);
export const idempotencyKeySchema = z.string().uuid();

export const quickOrderSchema = z
  .object({ userId: customerIdSchema, sku: skuSchema, idempotencyKey: idempotencyKeySchema })
  .strict();

export const consentToggleSchema = z
  .object({
    userId: customerIdSchema,
    purpose: purposeSchema,
    granted: z.boolean(),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export const marketingActionSchema = z
  .object({
    userId: customerIdSchema,
    channel: z.literal("sms"),
    message: z.string().trim().min(1).max(10_000).optional(),
  })
  .strict();

export const erasureSchema = z
  .object({ userId: customerIdSchema, confirm: z.literal(true), idempotencyKey: idempotencyKeySchema })
  .strict();

export const retentionSchema = z
  .object({
    userId: customerIdSchema,
    mode: z.enum(["notice", "expire"]),
    advanceNoticeDays: z.number().int().min(1).max(90).default(30),
  })
  .strict();

export const breachSchema = z
  .object({
    scenario: z.enum(["bulk_export", "field_scrape"]),
    actor: z.string().trim().max(120).optional(),
  })
  .strict();

/** AI output contract for breach narratives. */
export const breachNarrativeSchema = z.object({
  userAlert: z.string().min(1).max(4_000),
  regulatorDraft: z.string().min(1).max(10_000),
  severity: z.enum(["low", "medium", "high", "critical"]),
});
export type BreachNarrative = z.infer<typeof breachNarrativeSchema>;

