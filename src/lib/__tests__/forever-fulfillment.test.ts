import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";

vi.mock("@/lib/log", () => ({ log: vi.fn() }));

import {
  fulfillForeverCheckout,
  handleForeverRefund,
  isForeverSession,
  type FulfillmentAdmin,
} from "@/lib/forever-fulfillment";

const USER = "11111111-1111-4111-8111-111111111111";

function session(over: Partial<Stripe.Checkout.Session> = {}): Stripe.Checkout.Session {
  return {
    id: "cs_test_1",
    mode: "payment",
    payment_status: "paid",
    payment_intent: "pi_1",
    amount_total: 1500,
    currency: "usd",
    metadata: { supabase_user_id: USER, product: "forever_code" },
    ...over,
  } as Stripe.Checkout.Session;
}

function charge(over: Partial<Stripe.Charge> = {}): Stripe.Charge {
  return { id: "ch_1", payment_intent: "pi_1", refunded: true, metadata: {}, ...over } as Stripe.Charge;
}

/** A fake that follows the same rules as the SQL functions in the migration. */
function fakeDb(startSlots = 0, max = 3) {
  const state = {
    slots: startSlots,
    purchases: new Map<string, { pi: string; slots: number; refunded: boolean }>(),
    events: [] as string[],
  };
  const admin: FulfillmentAdmin = {
    rpc: async (fn, args) => {
      if (fn === "grant_forever_code") {
        const sid = String(args.p_session_id);
        const existing = state.purchases.get(sid);
        if (existing) return { data: existing.slots === 0 ? "over_cap" : "duplicate", error: null };
        if (state.slots >= Number(args.p_max_slots)) {
          state.purchases.set(sid, { pi: String(args.p_payment_intent_id), slots: 0, refunded: false });
          return { data: "over_cap", error: null };
        }
        state.purchases.set(sid, { pi: String(args.p_payment_intent_id), slots: 1, refunded: false });
        state.slots += 1;
        return { data: "granted", error: null };
      }
      if (fn === "refund_forever_code") {
        const row = [...state.purchases.values()].find((p) => p.pi === args.p_payment_intent_id);
        if (!row) return { data: "unknown", error: null };
        if (row.refunded) return { data: "duplicate", error: null };
        row.refunded = true;
        state.slots = Math.max(state.slots - row.slots, 0);
        return { data: "refunded", error: null };
      }
      return { data: null, error: { message: "unknown fn" } };
    },
    from: (table: string) => ({
      insert: async (row: { name: string }) => {
        state.events.push(`${table}:${row.name}`);
        return { error: null };
      },
    }),
  };
  void max;
  return { state, admin };
}

function fakeStripe(error?: unknown) {
  const refunds = vi.fn(async () => {
    if (error) throw error;
    return {};
  });
  return { refunds: { create: refunds }, spy: refunds };
}

describe("isForeverSession", () => {
  it("needs payment mode and the forever_code product", () => {
    expect(isForeverSession(session())).toBe(true);
    expect(isForeverSession(session({ mode: "subscription" }))).toBe(false);
    expect(isForeverSession(session({ metadata: { product: "other" } }))).toBe(false);
    expect(isForeverSession(session({ metadata: null }))).toBe(false);
  });
});

describe("fulfillForeverCheckout", () => {
  it("grants one slot for a paid Forever code", async () => {
    const { admin, state } = fakeDb();
    const stripe = fakeStripe();
    expect(await fulfillForeverCheckout(admin, stripe, session())).toBe("granted");
    expect(state.slots).toBe(1);
    expect(state.events).toEqual(["product_events:forever_purchase"]);
    expect(stripe.spy).not.toHaveBeenCalled();
  });

  it("passes the user, session, intent, amount and the 3 slot cap to the database", async () => {
    const rpc = vi.fn(async () => ({ data: "granted", error: null }));
    const admin: FulfillmentAdmin = { rpc, from: () => ({ insert: async () => ({ error: null }) }) };
    await fulfillForeverCheckout(admin, fakeStripe(), session());
    expect(rpc).toHaveBeenCalledWith("grant_forever_code", {
      p_user_id: USER,
      p_session_id: "cs_test_1",
      p_payment_intent_id: "pi_1",
      p_amount_cents: 1500,
      p_currency: "usd",
      p_max_slots: 3,
    });
  });

  it("is idempotent: the same session twice grants once", async () => {
    const { admin, state } = fakeDb();
    const stripe = fakeStripe();
    expect(await fulfillForeverCheckout(admin, stripe, session())).toBe("granted");
    expect(await fulfillForeverCheckout(admin, stripe, session())).toBe("duplicate");
    expect(await fulfillForeverCheckout(admin, stripe, session())).toBe("duplicate");
    expect(state.slots).toBe(1);
    expect(state.events).toHaveLength(1);
  });

  it("grants three, then refunds the fourth payment in full and grants nothing", async () => {
    const { admin, state } = fakeDb();
    const stripe = fakeStripe();
    for (const n of [1, 2, 3]) {
      expect(
        await fulfillForeverCheckout(admin, stripe, session({ id: `cs_${n}`, payment_intent: `pi_${n}` })),
      ).toBe("granted");
    }
    expect(state.slots).toBe(3);
    const fourth = session({ id: "cs_4", payment_intent: "pi_4" });
    expect(await fulfillForeverCheckout(admin, stripe, fourth)).toBe("over_cap_refunded");
    expect(state.slots).toBe(3);
    expect(stripe.spy).toHaveBeenCalledTimes(1);
    expect(stripe.spy).toHaveBeenCalledWith(
      expect.objectContaining({ payment_intent: "pi_4" }),
      { idempotencyKey: "forever-over-cap-cs_4" },
    );
  });

  it("retries a failed over-cap refund when the event is delivered again", async () => {
    const { admin } = fakeDb(3);
    const failing = fakeStripe(new Error("network"));
    const s = session({ id: "cs_9", payment_intent: "pi_9" });
    await expect(fulfillForeverCheckout(admin, failing, s)).rejects.toThrow("network");
    const ok = fakeStripe();
    expect(await fulfillForeverCheckout(admin, ok, s)).toBe("over_cap_refunded");
    expect(ok.spy).toHaveBeenCalledTimes(1);
  });

  it("treats an already refunded over-cap payment as done", async () => {
    const { admin } = fakeDb(3);
    const stripe = fakeStripe(Object.assign(new Error("already"), { code: "charge_already_refunded" }));
    expect(await fulfillForeverCheckout(admin, stripe, session({ id: "cs_x", payment_intent: "pi_x" }))).toBe(
      "over_cap_refunded",
    );
  });

  it("does nothing until the payment is actually paid", async () => {
    const { admin, state } = fakeDb();
    expect(await fulfillForeverCheckout(admin, fakeStripe(), session({ payment_status: "unpaid" }))).toBe("unpaid");
    expect(state.slots).toBe(0);
  });

  it("ignores other checkout sessions", async () => {
    const { admin, state } = fakeDb();
    const stripe = fakeStripe();
    expect(await fulfillForeverCheckout(admin, stripe, session({ mode: "subscription" }))).toBe("ignored");
    expect(await fulfillForeverCheckout(admin, stripe, session({ metadata: {} }))).toBe("ignored");
    expect(state.slots).toBe(0);
    expect(state.purchases.size).toBe(0);
  });

  it("throws (so Stripe retries) when the user id is missing or the database fails", async () => {
    const { admin } = fakeDb();
    await expect(
      fulfillForeverCheckout(admin, fakeStripe(), session({ metadata: { product: "forever_code" } })),
    ).rejects.toThrow("no user id");

    const broken: FulfillmentAdmin = {
      rpc: async () => ({ data: null, error: { message: "boom" } }),
      from: () => ({ insert: async () => ({ error: null }) }),
    };
    await expect(fulfillForeverCheckout(broken, fakeStripe(), session())).rejects.toThrow("boom");
  });

  it("accepts an expanded payment intent object", async () => {
    const { admin, state } = fakeDb();
    const s = session({ payment_intent: { id: "pi_obj" } as Stripe.PaymentIntent });
    expect(await fulfillForeverCheckout(admin, fakeStripe(), s)).toBe("granted");
    expect([...state.purchases.values()][0]?.pi).toBe("pi_obj");
  });
});

describe("handleForeverRefund", () => {
  it("removes the slot on a full refund", async () => {
    const { admin, state } = fakeDb();
    await fulfillForeverCheckout(admin, fakeStripe(), session());
    await fulfillForeverCheckout(admin, fakeStripe(), session({ id: "cs_2", payment_intent: "pi_2" }));
    expect(state.slots).toBe(2);
    expect(await handleForeverRefund(admin, charge())).toBe("refunded");
    expect(state.slots).toBe(1);
    expect(state.events).toContain("product_events:forever_refund");
  });

  it("is idempotent: the same refund twice removes one slot", async () => {
    const { admin, state } = fakeDb();
    await fulfillForeverCheckout(admin, fakeStripe(), session());
    await fulfillForeverCheckout(admin, fakeStripe(), session({ id: "cs_2", payment_intent: "pi_2" }));
    expect(await handleForeverRefund(admin, charge())).toBe("refunded");
    expect(await handleForeverRefund(admin, charge())).toBe("duplicate");
    expect(state.slots).toBe(1);
  });

  it("never takes the count below zero", async () => {
    const { admin, state } = fakeDb();
    await fulfillForeverCheckout(admin, fakeStripe(), session());
    state.slots = 0; // for example corrected by hand
    expect(await handleForeverRefund(admin, charge())).toBe("refunded");
    expect(state.slots).toBe(0);
  });

  it("leaves a partial refund for a human", async () => {
    const { admin, state } = fakeDb();
    await fulfillForeverCheckout(admin, fakeStripe(), session());
    expect(await handleForeverRefund(admin, charge({ refunded: false }))).toBe("partial");
    expect(state.slots).toBe(1);
  });

  it("ignores charges that are not Forever codes (like Pro subscriptions)", async () => {
    const { admin, state } = fakeDb();
    await fulfillForeverCheckout(admin, fakeStripe(), session());
    expect(await handleForeverRefund(admin, charge({ payment_intent: "pi_other" }))).toBe("unknown");
    expect(await handleForeverRefund(admin, charge({ payment_intent: null }))).toBe("ignored");
    expect(state.slots).toBe(1);
  });

  it("does not remove a slot for the automatic over-cap refund", async () => {
    const { admin, state } = fakeDb(3);
    const stripe = fakeStripe();
    await fulfillForeverCheckout(admin, stripe, session({ id: "cs_over", payment_intent: "pi_over" }));
    expect(await handleForeverRefund(admin, charge({ payment_intent: "pi_over" }))).toBe("refunded");
    expect(state.slots).toBe(3);
  });

  it("throws when the database fails so Stripe retries", async () => {
    const broken: FulfillmentAdmin = {
      rpc: async () => ({ data: null, error: { message: "down" } }),
      from: () => ({ insert: async () => ({ error: null }) }),
    };
    await expect(handleForeverRefund(broken, charge())).rejects.toThrow("down");
  });
});
