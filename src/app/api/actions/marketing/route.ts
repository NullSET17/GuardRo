import { z } from "zod";
import { getDemoStore, maskPhone, withGuardRO } from "@/lib/guardro-middleware";
import { getResponderAlertEmails, sendGmailNotification } from "@/lib/server/email";
import { fail, logServerError, ok } from "@/lib/server/security";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/actions/marketing
 * Wrapped by drop-in `withGuardRO("marketing_sms", handler)`.
 * - If consent is withdrawn or customer is erased, `withGuardRO` short-circuits with HTTP 403
 *   and appends `BLOCKED_ACTION` to `consent_hash_logs` BEFORE any Gmail or Telegram call.
 * - If consent is granted, dispatches live Gmail SMTP email (`recipientEmail` -> fallback `GMAIL_USER`)
 *   and Telegram Bot API alert (`<= 6000ms` timeout), falling back cleanly to `simulated_sms`.
 */

const TELEGRAM_TIMEOUT_MS = 5_500;

const MarketingBodySchema = z.object({
  campaignText: z.string().trim().min(1).max(10_000).optional(),
  customerName: z.string().trim().min(1).max(120).optional(),
  customerPhone: z.string().trim().min(1).max(32).optional(),
  recipientEmail: z.string().trim().email().optional().or(z.literal("")),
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

export const POST = withGuardRO("marketing_sms", async ({ userId, body, emitUsageReceipt }) => {
  const parsed = MarketingBodySchema.safeParse({
    campaignText: body.campaignText,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    recipientEmail: body.recipientEmail,
  });
  if (!parsed.success) {
    return fail(400, "Invalid marketing payload.");
  }

  try {
    const db = getSupabaseAdmin();
    let rawPhone: string | null = parsed.data.customerPhone ?? null;
    let customerName = parsed.data.customerName ?? "Ananya Kulkarni";
    let storedEmail: string | null = null;

    if (db) {
      const { data: userRow, error } = await db
        .from("users")
        .select("full_name, phone, email")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        logServerError("actions-marketing:user-read", error);
        return fail(500, "Internal error.");
      }
      if (!rawPhone && userRow && typeof userRow.phone === "string") {
        rawPhone = userRow.phone;
      }
      if (!parsed.data.customerName && userRow && typeof userRow.full_name === "string" && userRow.full_name.trim()) {
        customerName = userRow.full_name.trim();
      }
      if (userRow && typeof userRow.email === "string") {
        storedEmail = userRow.email;
      }
    } else {
      const demoUser = getDemoStore().users.get(userId);
      if (!rawPhone) rawPhone = demoUser?.phone ?? null;
      if (!parsed.data.customerName && demoUser?.fullName) {
        customerName = demoUser.fullName;
      }
      storedEmail = demoUser?.email ?? null;
    }

    const recipientPhone = maskPhone(rawPhone) ?? "masked";
    const explicitEmail = parsed.data.recipientEmail?.trim() || "";
    const fallbackResponderEmail = getResponderAlertEmails()[0] ?? null;
    const resolvedEmail = explicitEmail || storedEmail || fallbackResponderEmail || undefined;
    const messageText =
      parsed.data.campaignText ??
      `NammaCart Exclusive Offer for ${customerName} (${userId}): Flat 20% OFF on Handloom Kurtas! (Sent via GuardRO Approved Marketing Channel)`;

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

    const [emailResult, telegramSent, dataUsageReceipt] = await Promise.all([
      sendGmailNotification({
        to: resolvedEmail,
        subject: `NammaCart Exclusive Offer for ${customerName} (${userId})`,
        text: `${messageText}\n\nGuidance tool only — does not certify legal compliance.`,
      }),
      botToken && chatId
        ? dispatchTelegramMessage(botToken, chatId, messageText)
        : Promise.resolve(false),
      emitUsageReceipt({
        purposeLabel: "Promotional Offer Dispatch",
        fieldsAccessed: ["full_name", "phone", "email"],
        recipientEmail: resolvedEmail,
      }),
    ]);

    const channel =
      emailResult.sent && telegramSent
        ? "gmail_and_telegram"
        : emailResult.sent
          ? "gmail_live"
          : telegramSent
            ? "telegram_live"
            : "simulated_sms";

    return ok({
      sent: true,
      channel,
      emailSent: emailResult.sent,
      telegramSent,
      recipientEmail: emailResult.recipientEmail ?? (explicitEmail || storedEmail),
      recipientPhone,
      dataUsageReceipt,
    });
  } catch (err) {
    logServerError("actions-marketing", err);
    return fail(500, "Internal error.");
  }
});

