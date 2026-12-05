/**
 * Carries a "Go Pro" choice from /pricing through signup or login to Stripe
 * checkout. Every value that reaches a redirect goes through these helpers.
 */

import { isLaunchOfferValue, LAUNCH_OFFER } from "@/lib/launch-offer";

export const PRO_INTERVALS = ["monthly", "yearly"] as const;
export type ProInterval = (typeof PRO_INTERVALS)[number];

/** Only exact allowlisted values count. Anything else means "no Pro choice". */
export function parseProInterval(raw: unknown): ProInterval | null {
  if (typeof raw !== "string") return null;
  return (PRO_INTERVALS as readonly string[]).includes(raw)
    ? (raw as ProInterval)
    : null;
}

/** Signed-in page that sends the visitor on to Stripe checkout. */
export const UPGRADE_PATH = "/account/upgrade";

/** The only offer that can ride along with a Pro choice. */
export type ProOffer = typeof LAUNCH_OFFER.value;

/**
 * The launch offer applies to the yearly plan only. Anything else, including a
 * missing value, a different casing or an array, means "no offer".
 */
export function parseProOffer(
  interval: ProInterval | null,
  raw: unknown,
): ProOffer | null {
  if (interval !== "yearly") return null;
  return isLaunchOfferValue(raw) ? LAUNCH_OFFER.value : null;
}

export function upgradePath(
  interval: ProInterval,
  offer: ProOffer | null = null,
): string {
  const base = `${UPGRADE_PATH}?plan=${interval}`;
  return offer ? `${base}&${LAUNCH_OFFER.param}=${offer}` : base;
}

/**
 * Returns a same-site path to send someone to after auth, or the fallback.
 * Rejects absolute URLs, protocol-relative URLs ("//x"), backslash tricks
 * ("/\\x", which browsers treat like "//x") and control characters.
 */
export function safeNextPath(raw: unknown, fallback = "/dashboard"): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) {
    return fallback;
  }
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//")) return fallback;
  if (raw.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  try {
    const parsed = new URL(raw, "https://scanstone.invalid");
    if (parsed.origin !== "https://scanstone.invalid") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Where to go after auth: a valid Pro choice wins and goes to checkout,
 * otherwise a safe `next`, otherwise the dashboard.
 */
export function postAuthPath(
  plan: unknown,
  next: unknown,
  offer: unknown = null,
): string {
  const interval = parseProInterval(plan);
  if (interval) return upgradePath(interval, parseProOffer(interval, offer));
  return safeNextPath(next);
}

/** The /auth/callback URL used for email confirmation and sign-in links. */
export function authCallbackUrl(appUrl: string, nextPath: string): string {
  const base = appUrl.replace(/\/$/, "");
  return `${base}/auth/callback?next=${encodeURIComponent(safeNextPath(nextPath))}`;
}
