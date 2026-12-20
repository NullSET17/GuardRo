import "server-only";

import nodemailer from "nodemailer";
import { logServerError } from "@/lib/server/security";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * Server-only Gmail SMTP dispatcher using `nodemailer` (`GMAIL_USER` + `GMAIL_APP_PASSWORD`).
 * Never exposes credentials or SMTP stack traces to clients.
 */

const SMTP_TIMEOUT_MS = 5_500;

export interface EmailDispatchResult {
  sent: boolean;
  recipientEmail: string | null;
}

export async function sendGmailNotification(options: {
  to?: string | null;
  subject: string;
  text: string;
}): Promise<EmailDispatchResult> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.trim();
  const targetEmail = options.to?.trim() || gmailUser || null;

  if (!gmailUser || !gmailAppPassword || !targetEmail) {
    return { sent: false, recipientEmail: targetEmail };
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
      to: targetEmail,
      subject: options.subject,
      text: options.text,
    });

    return { sent: true, recipientEmail: targetEmail };
  } catch (err) {
    logServerError("email:gmail-smtp", err instanceof Error ? err.name : "send failed");
    return { sent: false, recipientEmail: targetEmail };
  }
}

