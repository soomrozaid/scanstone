import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { envServer } from "@/config/env.server";

/**
 * Stateless unsubscribe links for the offer lines in product emails. The token
 * is an HMAC of the user id, so a link can only opt out the account it was
 * made for. The opt-out itself is stored on the Supabase auth user
 * (user_metadata.promo_emails_optout), so no schema change is needed.
 */

export const PROMO_OPTOUT_KEY = "promo_emails_optout";

export function unsubscribeToken(userId: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`scanstone-promo-unsub-v1:${userId}`)
    .digest("hex")
    .slice(0, 40);
}

export function verifyUnsubscribeToken(
  userId: string,
  token: string,
  secret: string,
): boolean {
  const expected = Buffer.from(unsubscribeToken(userId, secret));
  const given = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function unsubscribeUrl(appUrl: string, userId: string): string {
  const token = unsubscribeToken(userId, envServer.SUPABASE_SECRET_KEY);
  return `${appUrl}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${token}`;
}
