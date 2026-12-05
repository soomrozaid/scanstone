import { PRICING } from "@/lib/plans";

/**
 * Time-limited launch offer for Pro yearly: $20 USD off the first year.
 * Backed by the Stripe coupon LAUNCH59 (amount_off 2000 USD, duration once,
 * Pro product only, redeem_by the same instant as `endsAt`). The renewal price
 * is the normal yearly price, and every message that mentions the offer says so.
 *
 * The coupon is applied by the checkout route only when the visitor arrives
 * through the offer link and the offer is still running.
 */
export const LAUNCH_OFFER = {
  param: "offer",
  value: "launch",
  couponId: "LAUNCH59",
  /** End of Dec 31, 2026 in Saskatchewan (UTC-6). Same instant as the coupon's redeem_by. */
  endsAt: "2027-01-01T05:59:59Z",
  endsLabel: "December 31, 2026",
  offUsd: 20,
} as const;

export const LAUNCH_FIRST_YEAR_USD = PRICING.yearly.amount - LAUNCH_OFFER.offUsd;

export function launchOfferActive(now: Date = new Date()): boolean {
  return now.getTime() <= Date.parse(LAUNCH_OFFER.endsAt);
}

export function isLaunchOfferValue(raw: unknown): boolean {
  return raw === LAUNCH_OFFER.value;
}

/** Signed-in checkout link that carries the offer. */
export function launchOfferPath(): string {
  return `/account/upgrade?plan=yearly&${LAUNCH_OFFER.param}=${LAUNCH_OFFER.value}`;
}

/** One honest sentence about the price, reused by emails and the dashboard. */
export function launchOfferTerms(): string {
  return `Pro yearly is $${LAUNCH_FIRST_YEAR_USD} USD for your first year (normally ${PRICING.yearly.label}), then ${PRICING.yearly.label} unless you cancel. The offer ends ${LAUNCH_OFFER.endsLabel}. Cancel any time and every code keeps working.`;
}
