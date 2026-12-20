import { z } from "zod";
import { getDemoStore, maskPhone, withGuardRO } from "@/lib/guardro-middleware";
import { fail, logServerError, ok } from "@/lib/server/security";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/actions/marketing
 * Wrapped by drop-in `withGuardRO("marketing_sms", handler)`.
 * - If consent is withdrawn or customer is erased, `withGuardRO` short-circuits with HTTP 403
 *   and appends `BLOCKED_ACTION` to `consent_hash_logs` BEFORE this handler or Telegram is contacted.
 * - If consent is granted and server-only Telegram env vars are configured, dispatches a live
 *   message via Telegram Bot API with a <= 6000ms AbortController timeout.
 * - If Telegram env vars are missing (or upstream fails), falls back cleanly to `simulated_sms`.
 */

const TELEGRAM_TIMEOUT_MS = 5_500;

const CampaignSchema = z.object({
  campaignText: z.string().trim().min(1).max(10_000).optional(),
});

async function dispatchTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS);

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      logServerError("actions-marketing:telegram", `HTTP ${response.status}`);
      return false;
    }
    return true;
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    logServerError(
      "actions-marketing:telegram",
      timedOut ? `timeout after ${TELEGRAM_TIMEOUT_MS}ms` : "request failed",
    );
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export const POST = withGuardRO("marketing_sms", async ({ userId, body }) => {
  const campaignParsed = CampaignSchema.safeParse({ campaignText: body.campaignText });
  if (!campaignParsed.success) {
    return fail(400, "Invalid campaignText.");
  }

  try {
    const db = getSupabaseAdmin();
    let rawPhone: string | null = null;
    let customerName = "Ananya Kulkarni";

    if (db) {
      const { data: userRow, error } = await db
        .from("users")
        .select("full_name, phone")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        logServerError("actions-marketing:user-read", error);
        return fail(500, "Internal error.");
      }
      rawPhone = userRow && typeof userRow.phone === "string" ? userRow.phone : null;
      if (userRow && typeof userRow.full_name === "string" && userRow.full_name.trim()) {
        customerName = userRow.full_name.trim();
      }
    } else {
      const demoUser = getDemoStore().users.get(userId);
      rawPhone = demoUser?.phone ?? null;
      if (demoUser?.fullName) {
        customerName = demoUser.fullName;
      }
    }

    const recipientPhone = maskPhone(rawPhone) ?? "masked";
    const messageText =
      campaignParsed.data.campaignText ??
      `ShopBharat Exclusive Offer for ${customerName} (${userId}): Flat 20% OFF on Handloom Kurtas! (Sent via GuardRO Approved Marketing Channel)`;

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

    if (botToken && chatId) {
      const delivered = await dispatchTelegramMessage(botToken, chatId, messageText);
      if (delivered) {
        return ok({
          sent: true,
          channel: "telegram_live" as const,
          recipientPhone,
        });
      }
    }

    return ok({
      sent: true,
      channel: "simulated_sms" as const,
      recipientPhone,
    });
  } catch (err) {
    logServerError("actions-marketing", err);
    return fail(500, "Internal error.");
  }
});
