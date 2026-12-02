import { FOREVER_CODE, limitsFor } from "@/lib/plans";

/**
 * Pure rules for the one-time Forever code test. No env, no database, so the
 * same logic can be used by pages, server actions, routes and tests.
 */

export const FOREVER_PRODUCT = "forever_code";

/** Where a buyer started, so Stripe can send them back to the same screen. */
export type ForeverReturn =
  | { kind: "new" }
  | { kind: "shorten" }
  | { kind: "edit"; id: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parses the form value "new", "shorten" or "edit:<uuid>". Anything else is "new". */
export function parseForeverReturn(raw: unknown): ForeverReturn {
  if (raw === "shorten") return { kind: "shorten" };
  if (typeof raw === "string" && raw.startsWith("edit:")) {
    const id = raw.slice(5);
    if (UUID_RE.test(id)) return { kind: "edit", id: id.toLowerCase() };
  }
  return { kind: "new" };
}

export function foreverReturnPath(ret: ForeverReturn): string {
  switch (ret.kind) {
    case "shorten":
      return "/dashboard/shorten";
    case "edit":
      return `/dashboard/codes/${ret.id}`;
    default:
      return "/dashboard/new";
  }
}

/** The price id counts only if it looks like a Stripe price id. Unset means off. */
export function normalizeForeverPriceId(raw: string | null | undefined): string | null {
  const id = (raw ?? "").trim();
  return id.startsWith("price_") && id.length > 6 ? id : null;
}

export function isForeverCodeEnabled(priceId: string | null | undefined): boolean {
  return normalizeForeverPriceId(priceId) !== null;
}

export function clampExtraSlots(extra: number | null | undefined): number {
  return Math.min(
    Math.max(Math.trunc(Number(extra) || 0), 0),
    FOREVER_CODE.maxPerAccount,
  );
}

export function foreverSlotsRemaining(extra: number | null | undefined): number {
  return FOREVER_CODE.maxPerAccount - clampExtraSlots(extra);
}

export type ForeverOfferInput = {
  plan: string | null | undefined;
  extraSlots: number | null | undefined;
  /** How many codes and short URLs the account has now. */
  used: number;
  /** What the person is trying to do. */
  action: "create" | "edit";
  /** Whether STRIPE_FOREVER_CODE_PRICE_ID is set. */
  enabled: boolean;
};

export type ForeverOffer =
  /** Nothing to show: normal form, or the old behavior. */
  | { show: false }
  /**
   * Show the focused screen.
   * - create / edit: a Forever code can be bought (canBuy true).
   * - capped: no purchase can help (3 slots already bought, or the account is
   *   so far over the cap that one more slot would not unlock editing), so
   *   the screen points to deleting a code or Pro.
   */
  | {
      show: true;
      variant: "create" | "edit" | "capped";
      canBuy: boolean;
      cap: number;
      used: number;
      /** How many codes over the cap the account is (0 at the cap). */
      over: number;
      extraSlots: number;
    };

/**
 * Decides whether to show the Forever code screen.
 * - create: shown at the cap (10 + bought slots), so the next code would be over it.
 * - edit: shown only when the account is OVER its cap. Editing at or under the cap is free.
 * - never for Pro, and never when selling is switched off.
 */
export function foreverOffer(input: ForeverOfferInput): ForeverOffer {
  if (!input.enabled || input.plan === "pro") return { show: false };
  const extraSlots = clampExtraSlots(input.extraSlots);
  const cap = limitsFor(input.plan, extraSlots).maxCodes;
  const atLimit =
    input.action === "create" ? input.used >= cap : input.used > cap;
  if (!atLimit) return { show: false };
  const remaining = foreverSlotsRemaining(extraSlots);
  const over = Math.max(input.used - cap, 0);
  // To edit again the account must be at or under its cap. Buying the rest of
  // the slots has to be enough to get there, otherwise do not sell.
  const canBuy =
    remaining > 0 && (input.action === "create" || over <= remaining);
  return {
    show: true,
    variant: canBuy ? input.action : "capped",
    canBuy,
    cap,
    used: input.used,
    over,
    extraSlots,
  };
}

export const FOREVER_EVENT_NAMES = [
  "forever_limit_view",
  "forever_checkout_click",
  "forever_purchase",
  "forever_refund",
  "pro_checkout_from_limit_click",
] as const;
export type ForeverEventName = (typeof FOREVER_EVENT_NAMES)[number];

/** Events the browser may report. Purchases and refunds come only from the webhook. */
export const CLIENT_EVENT_NAMES = [
  "forever_limit_view",
  "pro_checkout_from_limit_click",
] as const;

export const FOREVER_VARIANTS = ["create", "edit", "capped"] as const;
export type ForeverVariant = (typeof FOREVER_VARIANTS)[number];

export function isClientEventName(v: unknown): v is (typeof CLIENT_EVENT_NAMES)[number] {
  return typeof v === "string" && (CLIENT_EVENT_NAMES as readonly string[]).includes(v);
}

export function isForeverVariant(v: unknown): v is ForeverVariant {
  return typeof v === "string" && (FOREVER_VARIANTS as readonly string[]).includes(v);
}

/** Screen copy. Plain words, no em dashes. */
export const FOREVER_COPY = {
  createTitle: "Need one more code?",
  editTitle: "Destinations are locked for now",
  cappedTitle: "You've used all your extra codes",
  offer:
    "For $15 USD once, you can add one more editable code that never expires. No subscription, and nothing renews.",
  editOffer:
    "For $15 USD once, you can add one permanent editable slot. No subscription, and nothing renews.",
  button: "Add a Forever code, $15",
  refundLine:
    "One-time payment, handled by Stripe. Ask hello@scanstone.ca within 14 days if you need a refund. The refund goes back to the same payment method and usually shows up in 5 to 10 business days.",
  proLead: "Need a lot more? ",
  proLink: "Pro",
  proTail:
    " is $9 USD a month or $79 USD a year for 500 codes, branded QR codes, full scan history, and CSV export.",
  decline: "Not now, back to my codes",
  cappedBody:
    "That is the most Forever codes one account can add. Your existing links keep working, and you can delete a code you no longer need to make room. Pro raises the limit to 500.",
  cappedButton: "See Pro",
  readyTitle: "Your extra slot is ready",
  readyBody:
    "You now have one more editable code on this account. It never expires, and there is no subscription. You can create it now.",
  pendingTitle: "Payment received",
  pendingBody:
    "Your extra slot is being added. If this page still shows your old limit, wait a few seconds and refresh. A receipt is on its way from Stripe.",
} as const;

/** Stripe Checkout text shown next to the pay button. */
export const FOREVER_CHECKOUT_MESSAGE =
  "One-time payment. No subscription, and it never expires. Email hello@scanstone.ca within 14 days for a full refund.";

export function foreverCreateBody(used: number, extraSlots: number): string {
  const label =
    extraSlots > 0
      ? `all ${used} codes and short links on your account`
      : `all ${used} free codes and short links`;
  return `You've used ${label}. The ones you already have keep working, and you can still change where they go.`;
}

export function foreverEditBody(over: number): string {
  const how =
    over > 1
      ? `You are ${over} codes over your limit, usually because links you made as a guest were saved to this account.`
      : "You have more codes than your plan includes, usually because links you made as a guest were saved to this account.";
  return `${how} Every link keeps working. To change a destination, delete a code you do not need, or add a slot.`;
}

export function foreverCappedBody(used: number): string {
  return `You have ${used} codes and short links. ${FOREVER_COPY.cappedBody}`;
}
