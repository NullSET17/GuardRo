import "server-only";

import nodemailer from "nodemailer";
import { logServerError } from "@/lib/server/security";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * Server-only Gmail SMTP dispatcher using `nodemailer` (`GMAIL_USER` + `GMAIL_APP_PASSWORD`).
 * Supports single recipient (logged-in customer promotional alerts) and comma-separated
 * multi-recipient lists (`RESPONDER_ALERT_EMAIL` + affected customer for breach alerts).
 * Never exposes credentials or SMTP stack traces to clients.
 */

const SMTP_TIMEOUT_MS = 5_500;

export const DEFAULT_RESPONDER_EMAILS =
  "vinayss8147@gmail.com,ramogh38@gmail.com,vinayakumarkulageri@gmail.com";

export interface EmailDispatchResult {
  sent: boolean;
  recipientEmail: string | null;
  recipients: string[];
}

export function normalizeEmailList(input: string | readonly string[] | null | undefined): string[] {
  if (!input) return [];
  const rawItems = typeof input === "string" ? input.split(",") : input;
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawItems) {
    for (const part of item.split(",")) {
      const cleaned = part.trim();
      const lower = cleaned.toLowerCase();
      if (cleaned && cleaned.includes("@") && !seen.has(lower)) {
        seen.add(lower);
        result.push(cleaned);
      }
    }
  }
  return result;
}

/**
 * Parses comma-separated `RESPONDER_ALERT_EMAIL` env var, defaulting to the
 * 3-member GuardRO responder team list when unset.
 */
export function getResponderAlertEmails(): string[] {
  const envList = process.env.RESPONDER_ALERT_EMAIL?.trim();
  return normalizeEmailList(envList || DEFAULT_RESPONDER_EMAILS);
}

export async function sendGmailNotification(options: {
  to?: string | readonly string[] | null;
  subject: string;
  text: string;
}): Promise<EmailDispatchResult> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.trim();

  let recipients = normalizeEmailList(options.to);
  if (recipients.length === 0) {
    const fallbackResponder = getResponderAlertEmails()[0];
    if (fallbackResponder) {
      recipients = [fallbackResponder];
    } else if (gmailUser) {
      recipients = [gmailUser];
    }
  }

  const recipientEmail = recipients.length > 0 ? recipients.join(", ") : null;

  if (!gmailUser || !gmailAppPassword || recipients.length === 0) {
    return { sent: false, recipientEmail, recipients };
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
    });

    await transporter.sendMail({
      from: `"NammaCart × GuardRO" <${gmailUser}>`,
      to: recipients.join(", "),
      subject: options.subject,
      text: options.text,
    });

    return { sent: true, recipientEmail, recipients };
  } catch (err) {
    logServerError("email:gmail-smtp", err instanceof Error ? err.name : "send failed");
    return { sent: false, recipientEmail, recipients };
  }
}
