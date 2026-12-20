import "server-only";

import nodemailer, { type Transporter } from "nodemailer";
import { logServerError } from "@/lib/server/security";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * Server-only SMTP / Gmail dispatcher using `nodemailer`.
 * Supports standard SMTP env vars (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)
 * as well as Gmail shortcuts (`GMAIL_USER`, `GMAIL_APP_PASSWORD`).
 * Never exposes credentials or SMTP stack traces to clients.
 */

const SMTP_TIMEOUT_MS = 15_000;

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

function buildTransporter(): { transporter: Transporter; fromAddress: string } | null {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpPortRaw = process.env.SMTP_PORT?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();

  if (smtpHost && smtpUser && smtpPass) {
    const port = Number(smtpPortRaw) || 587;
    return {
      fromAddress: smtpUser,
      transporter: nodemailer.createTransport({
        host: smtpHost,
        port,
        secure: port === 465,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: SMTP_TIMEOUT_MS,
        greetingTimeout: SMTP_TIMEOUT_MS,
        socketTimeout: SMTP_TIMEOUT_MS,
      }),
    };
  }

  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.trim();
  if (gmailUser && gmailAppPassword) {
    return {
      fromAddress: gmailUser,
      transporter: nodemailer.createTransport({
        service: "gmail",
        auth: { user: gmailUser, pass: gmailAppPassword },
        connectionTimeout: SMTP_TIMEOUT_MS,
        greetingTimeout: SMTP_TIMEOUT_MS,
        socketTimeout: SMTP_TIMEOUT_MS,
      }),
    };
  }

  return null;
}

export async function sendGmailNotification(options: {
  to?: string | readonly string[] | null;
  subject: string;
  text: string;
}): Promise<EmailDispatchResult> {
  const transportBundle = buildTransporter();

  let recipients = normalizeEmailList(options.to);
  if (recipients.length === 0) {
    const fallbackResponder = getResponderAlertEmails()[0];
    if (fallbackResponder) {
      recipients = [fallbackResponder];
    } else if (transportBundle?.fromAddress) {
      recipients = [transportBundle.fromAddress];
    }
  }

  const recipientEmail = recipients.length > 0 ? recipients.join(", ") : null;

  if (!transportBundle || recipients.length === 0) {
    return { sent: false, recipientEmail, recipients };
  }

  try {
    await transportBundle.transporter.sendMail({
      from: `"NammaCart × GuardRO" <${transportBundle.fromAddress}>`,
      to: recipients.join(", "),
      subject: options.subject,
      text: options.text,
    });

    return { sent: true, recipientEmail, recipients };
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err && typeof err.code === "string"
        ? err.code
        : "SEND_FAILED";
    logServerError("email:smtp", code);
    return { sent: false, recipientEmail, recipients };
  }
}
