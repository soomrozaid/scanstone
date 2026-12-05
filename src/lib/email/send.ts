import "server-only";
import { envServer } from "@/config/env.server";
import { log } from "@/lib/log";
import type { RenderedEmail } from "@/lib/email/templates";

export interface OutgoingEmail extends RenderedEmail {
  to: string;
  /** Stable key so a retried send cannot deliver twice. */
  idempotencyKey: string;
  /** When set (the email carries an offer), adds one-click List-Unsubscribe headers. */
  listUnsubscribeUrl?: string;
}

/** True when product emails are configured. Otherwise nothing is sent. */
export function productEmailEnabled(): boolean {
  return Boolean(envServer.RESEND_API_KEY && envServer.EMAIL_FROM);
}

/**
 * Sends one email through the Resend REST API. Never throws: returns false on
 * any failure so callers can release their dedupe claim and move on.
 */
export async function sendProductEmail(email: OutgoingEmail): Promise<boolean> {
  if (!productEmailEnabled()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${envServer.RESEND_API_KEY}`,
        "content-type": "application/json",
        "idempotency-key": email.idempotencyKey,
      },
      body: JSON.stringify({
        from: envServer.EMAIL_FROM,
        to: [email.to],
        reply_to: "hello@scanstone.ca",
        subject: email.subject,
        text: email.text,
        html: email.html,
        headers: email.listUnsubscribeUrl
          ? {
              "List-Unsubscribe": `<${email.listUnsubscribeUrl}>, <mailto:hello@scanstone.ca?subject=Unsubscribe>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            }
          : {
              "List-Unsubscribe": "<mailto:hello@scanstone.ca?subject=Unsubscribe>",
            },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      log("error", "product_email_failed", { status: res.status });
      return false;
    }
    return true;
  } catch (error) {
    log("error", "product_email_threw", { error: String(error) });
    return false;
  }
}
