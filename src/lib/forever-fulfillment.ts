import type Stripe from "stripe";
import { log } from "@/lib/log";
import { FOREVER_CODE } from "@/lib/plans";
import { FOREVER_PRODUCT } from "@/lib/forever-code";

/** The slice of the Supabase admin client used here, so tests can fake it. */
export type FulfillmentAdmin = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any;
};

/** The slice of the Stripe client used here. */
export type FulfillmentStripe = {
  refunds: {
    create: (
      params: Stripe.RefundCreateParams,
      options?: Stripe.RequestOptions,
    ) => Promise<unknown>;
  };
};

export function isForeverSession(session: Stripe.Checkout.Session): boolean {
  return (
    session.mode === "payment" && session.metadata?.product === FOREVER_PRODUCT
  );
}

function paymentIntentId(
  pi: string | Stripe.PaymentIntent | null | undefined,
): string | null {
  if (!pi) return null;
  return typeof pi === "string" ? pi : pi.id;
}

export type FulfillResult =
  | "ignored"
  | "unpaid"
  | "granted"
  | "duplicate"
  | "over_cap_refunded";

/**
 * Grants one slot for a paid Forever code Checkout session. Safe to call more
 * than once for the same session: the database keeps one row per session id.
 * If the account is already at the cap (for example two tabs paid at once),
 * the extra payment is refunded in full automatically.
 */
export async function fulfillForeverCheckout(
  admin: FulfillmentAdmin,
  stripe: FulfillmentStripe,
  session: Stripe.Checkout.Session,
): Promise<FulfillResult> {
  if (!isForeverSession(session)) return "ignored";
  // Card payments are "paid" immediately. Delayed methods arrive later via the
  // async_payment_succeeded event, which calls this again.
  if (session.payment_status !== "paid") return "unpaid";

  const userId = session.metadata?.supabase_user_id;
  if (!userId) throw new Error(`Forever code session ${session.id} has no user id`);
  const intent = paymentIntentId(session.payment_intent);

  const { data, error } = await admin.rpc("grant_forever_code", {
    p_user_id: userId,
    p_session_id: session.id,
    p_payment_intent_id: intent,
    p_amount_cents: session.amount_total ?? 0,
    p_currency: session.currency ?? "usd",
    p_max_slots: FOREVER_CODE.maxPerAccount,
  });
  if (error) throw new Error(`grant_forever_code failed: ${error.message}`);

  if (data === "duplicate") return "duplicate";

  if (data === "over_cap") {
    if (!intent) throw new Error(`Over-cap session ${session.id} has no payment intent to refund`);
    // Idempotency key keeps a retried webhook from creating a second refund.
    try {
      await stripe.refunds.create(
        { payment_intent: intent, reason: "duplicate", metadata: { reason: "forever_code_over_cap" } },
        { idempotencyKey: `forever-over-cap-${session.id}` },
      );
    } catch (e) {
      // A retried event after the refund already went through is fine.
      if ((e as { code?: string })?.code !== "charge_already_refunded") throw e;
    }
    log("warn", "forever_code_over_cap_refunded", { user: userId });
    return "over_cap_refunded";
  }

  log("info", "forever_code_granted", { user: userId });
  await admin.from("product_events").insert({
    user_id: userId,
    name: "forever_purchase",
    variant: null,
    path: null,
  });
  return "granted";
}

export type RefundResult = "ignored" | "partial" | "refunded" | "duplicate" | "unknown";

/**
 * Handles charge.refunded. Only a full refund takes the slot back; the code
 * itself stays live. Partial refunds are logged for a human to look at.
 */
export async function handleForeverRefund(
  admin: FulfillmentAdmin,
  charge: Stripe.Charge,
): Promise<RefundResult> {
  const intent = paymentIntentId(charge.payment_intent);
  if (!intent) return "ignored";
  if (!charge.refunded) {
    // `refunded` is true only when the whole charge was refunded.
    log("warn", "forever_code_partial_refund", { charge: charge.id });
    return "partial";
  }

  const { data, error } = await admin.rpc("refund_forever_code", {
    p_payment_intent_id: intent,
  });
  if (error) throw new Error(`refund_forever_code failed: ${error.message}`);

  if (data === "refunded") {
    const userId = charge.metadata?.supabase_user_id ?? null;
    await admin.from("product_events").insert({
      user_id: userId,
      name: "forever_refund",
      variant: null,
      path: null,
    });
    log("info", "forever_code_refunded", {});
    return "refunded";
  }
  if (data === "duplicate") return "duplicate";
  return "unknown"; // a subscription charge or something else: not ours
}
