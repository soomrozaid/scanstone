import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/log", () => ({ log: vi.fn() }));

type Row = Record<string, unknown>;
const { env, auth, db, stripeMock } = vi.hoisted(() => {
  const env = {
    APP_URL: "https://app.example",
    STRIPE_WEBHOOK_SECRET: "whsec_test",
    STRIPE_FOREVER_CODE_PRICE_ID: undefined as string | undefined,
  };
  const auth = {
    user: { id: "user-1", email: "a@b.co" } as { id: string; email: string } | null,
  };
  const db = {
    profile: { stripe_customer_id: "cus_1", plan: "free", extra_code_slots: 0 } as Record<string, unknown>,
    profileError: null as { message: string } | null,
    stripeEvents: new Set<string>(),
    inserts: [] as Array<{ table: string; row: Record<string, unknown> }>,
    deleted: [] as string[],
    rpcResult: "granted" as string,
    rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  };
  const stripeMock = {
    customers: { create: vi.fn(async () => ({ id: "cus_new" })) },
    checkout: {
      sessions: {
        create: vi.fn(async (params: Record<string, unknown>) => {
          void params;
          return { url: "https://checkout.stripe.test/s/1" };
        }),
      },
    },
    refunds: { create: vi.fn(async () => ({})) },
    subscriptions: { retrieve: vi.fn() },
    webhooks: { constructEventAsync: vi.fn() },
  };
  return { env, auth, db, stripeMock };
});
vi.mock("@/config/env.server", () => ({
  envServer: new Proxy({}, { get: (_t, p: string) => (env as Record<string, unknown>)[p] }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: auth.user } }) },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: (table: string) => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: db.profileError ? null : db.profile, error: db.profileError }) }) }),
      update: () => ({
        eq: () =>
          Object.assign(Promise.resolve({ error: null }), {
            select: async () => ({ data: [{ id: "user-1" }], error: null }),
          }),
      }),
      insert: async (row: Row) => {
        db.inserts.push({ table, row });
        if (table === "stripe_events") {
          if (db.stripeEvents.has(String(row.id))) return { error: { code: "23505", message: "dup" } };
          db.stripeEvents.add(String(row.id));
        }
        return { error: null };
      },
      delete: () => ({
        eq: async (_c: string, id: string) => {
          db.deleted.push(id);
          db.stripeEvents.delete(id);
          return { error: null };
        },
      }),
    }),
    rpc: async (fn: string, args: Row) => {
      db.rpcCalls.push({ fn, args });
      return { data: db.rpcResult, error: null };
    },
  }),
}));

vi.mock("@/lib/stripe", () => ({ stripe: stripeMock }));

import { POST as checkout } from "@/app/api/stripe/forever/route";
import { POST as webhook } from "@/app/api/stripe/webhook/route";
import { POST as events } from "@/app/api/events/forever/route";
import { getForeverPriceId, foreverCodeEnabled } from "@/lib/forever-code.server";

const ID = "11111111-1111-4111-8111-111111111111";

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return new Request("https://app.example/api/stripe/forever", { method: "POST", body: f });
}

beforeEach(() => {
  env.STRIPE_FOREVER_CODE_PRICE_ID = undefined;
  auth.user = { id: "user-1", email: "a@b.co" };
  db.profile = { stripe_customer_id: "cus_1", plan: "free", extra_code_slots: 0 };
  db.stripeEvents.clear();
  db.inserts = [];
  db.deleted = [];
  db.rpcResult = "granted";
  db.rpcCalls = [];
  vi.clearAllMocks();
});

describe("switched off by default", () => {
  it("is off when STRIPE_FOREVER_CODE_PRICE_ID is unset", () => {
    expect(getForeverPriceId()).toBeNull();
    expect(foreverCodeEnabled()).toBe(false);
  });

  it("is off when the value is not a price id, and on for a price id", () => {
    env.STRIPE_FOREVER_CODE_PRICE_ID = "prod_123";
    expect(foreverCodeEnabled()).toBe(false);
    env.STRIPE_FOREVER_CODE_PRICE_ID = "price_123";
    expect(foreverCodeEnabled()).toBe(true);
  });

  it("checkout does nothing and creates no Stripe objects when off", async () => {
    const res = await checkout(form({ from: "new" }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://app.example/dashboard/new");
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
    expect(stripeMock.customers.create).not.toHaveBeenCalled();
  });
});

describe("POST /api/stripe/forever", () => {
  beforeEach(() => {
    env.STRIPE_FOREVER_CODE_PRICE_ID = "price_forever";
    db.profileError = null;
  });

  it("does not take payment when the Forever code migration is missing", async () => {
    db.profileError = { message: 'column profiles.extra_code_slots does not exist' };
    const res = await checkout(form({ from: "new" }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://app.example/dashboard/new");
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("rejects signed-out visitors", async () => {
    auth.user = null;
    expect((await checkout(form({ from: "new" }))).status).toBe(401);
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("starts a one-time payment Checkout with the Forever code price", async () => {
    const res = await checkout(form({ from: "shorten" }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://checkout.stripe.test/s/1");
    expect(stripeMock.checkout.sessions.create).toHaveBeenCalledTimes(1);
    const params = stripeMock.checkout.sessions.create.mock.calls[0]?.[0] as Row;
    expect(params.mode).toBe("payment");
    expect(params.customer).toBe("cus_1");
    expect(params.line_items).toEqual([{ price: "price_forever", quantity: 1 }]);
    expect(params.metadata).toEqual({ supabase_user_id: "user-1", product: "forever_code" });
    expect((params.payment_intent_data as Row).metadata).toEqual({
      supabase_user_id: "user-1",
      product: "forever_code",
    });
    expect((params.payment_intent_data as Row).statement_descriptor_suffix).toBe("SCANSTONE");
    expect(params.success_url).toBe("https://app.example/dashboard/shorten?unlocked=1");
    expect(params.cancel_url).toBe("https://app.example/dashboard/shorten");
    expect(JSON.stringify(params.custom_text)).toContain("14 days");
    expect(params).not.toHaveProperty("subscription_data");
    expect(db.inserts.some((i) => i.table === "product_events" && i.row.name === "forever_checkout_click")).toBe(true);
  });

  it("returns an editor to the code they were editing", async () => {
    await checkout(form({ from: `edit:${ID}` }));
    const params = stripeMock.checkout.sessions.create.mock.calls[0]?.[0] as Row;
    expect(params.success_url).toBe(`https://app.example/dashboard/codes/${ID}?unlocked=1`);
  });

  it("never redirects to an address the visitor supplies", async () => {
    await checkout(form({ from: "https://evil.example" }));
    const params = stripeMock.checkout.sessions.create.mock.calls[0]?.[0] as Row;
    expect(String(params.success_url).startsWith("https://app.example/dashboard/")).toBe(true);
  });

  it("creates a Stripe customer when there is none", async () => {
    db.profile = { stripe_customer_id: null, plan: "free", extra_code_slots: 0 };
    await checkout(form({ from: "new" }));
    expect(stripeMock.customers.create).toHaveBeenCalledTimes(1);
    const params = stripeMock.checkout.sessions.create.mock.calls[0]?.[0] as Row;
    expect(params.customer).toBe("cus_new");
  });

  it("does not sell a 4th slot", async () => {
    db.profile = { stripe_customer_id: "cus_1", plan: "free", extra_code_slots: 3 };
    const res = await checkout(form({ from: "new" }));
    expect(res.headers.get("location")).toBe("https://app.example/dashboard/new");
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("does not sell to Pro accounts", async () => {
    db.profile = { stripe_customer_id: "cus_1", plan: "pro", extra_code_slots: 0 };
    const res = await checkout(form({ from: "new" }));
    expect(res.headers.get("location")).toBe("https://app.example/account");
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("falls back to the account page if Stripe fails, without charging", async () => {
    stripeMock.checkout.sessions.create.mockRejectedValueOnce(new Error("stripe down"));
    const res = await checkout(form({ from: "new" }));
    expect(res.headers.get("location")).toBe("https://app.example/account?billing_error=1");
  });
});

describe("POST /api/stripe/webhook for Forever codes", () => {
  function send(event: Record<string, unknown>) {
    stripeMock.webhooks.constructEventAsync.mockResolvedValue(event);
    return webhook(
      new Request("https://app.example/api/stripe/webhook", {
        method: "POST",
        body: "{}",
        headers: { "stripe-signature": "sig" },
      }),
    );
  }
  const paid = {
    id: "evt_1",
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_1",
        mode: "payment",
        payment_status: "paid",
        payment_intent: "pi_1",
        amount_total: 1500,
        currency: "usd",
        metadata: { supabase_user_id: "user-1", product: "forever_code" },
      },
    },
  };

  it("grants a slot on checkout.session.completed", async () => {
    const res = await send(paid);
    expect(res.status).toBe(200);
    expect(db.rpcCalls).toHaveLength(1);
    expect(db.rpcCalls[0]?.fn).toBe("grant_forever_code");
    expect(db.rpcCalls[0]?.args).toMatchObject({ p_user_id: "user-1", p_session_id: "cs_1", p_max_slots: 3 });
  });

  it("acks a replayed event without granting again", async () => {
    await send(paid);
    const again = await send(paid);
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ duplicate: true });
    expect(db.rpcCalls).toHaveLength(1);
  });

  it("handles a delayed payment that succeeds later", async () => {
    const res = await send({ ...paid, id: "evt_async", type: "checkout.session.async_payment_succeeded" });
    expect(res.status).toBe(200);
    expect(db.rpcCalls[0]?.fn).toBe("grant_forever_code");
  });

  it("refunds the extra payment automatically when the account is at the cap", async () => {
    db.rpcResult = "over_cap";
    const res = await send(paid);
    expect(res.status).toBe(200);
    expect(stripeMock.refunds.create).toHaveBeenCalledTimes(1);
  });

  it("removes the slot on charge.refunded for a full refund", async () => {
    db.rpcResult = "refunded";
    const res = await send({
      id: "evt_r1",
      type: "charge.refunded",
      data: { object: { id: "ch_1", payment_intent: "pi_1", refunded: true, metadata: {} } },
    });
    expect(res.status).toBe(200);
    expect(db.rpcCalls[0]).toMatchObject({ fn: "refund_forever_code", args: { p_payment_intent_id: "pi_1" } });
  });

  it("does not touch slots on a partial refund", async () => {
    await send({
      id: "evt_r2",
      type: "charge.refunded",
      data: { object: { id: "ch_1", payment_intent: "pi_1", refunded: false, metadata: {} } },
    });
    expect(db.rpcCalls).toHaveLength(0);
  });

  it("ignores a one-time payment session that is not a Forever code", async () => {
    await send({
      ...paid,
      id: "evt_other",
      data: { object: { ...paid.data.object, metadata: { product: "something_else" } } },
    });
    expect(db.rpcCalls).toHaveLength(0);
  });

  it("leaves subscription checkouts to the existing handler", async () => {
    stripeMock.subscriptions.retrieve.mockResolvedValue({
      id: "sub_1",
      status: "active",
      customer: "cus_1",
      metadata: { supabase_user_id: "user-1" },
      items: { data: [{ current_period_end: 1893456000 }] },
    });
    const res = await send({
      id: "evt_sub",
      type: "checkout.session.completed",
      data: { object: { id: "cs_sub", mode: "subscription", subscription: "sub_1", metadata: {} } },
    });
    expect(res.status).toBe(200);
    expect(stripeMock.subscriptions.retrieve).toHaveBeenCalledTimes(1);
    expect(db.rpcCalls).toHaveLength(0);
  });

  it("returns 500 and clears the idempotency marker if fulfilment fails, so Stripe retries", async () => {
    const bad = {
      ...paid,
      id: "evt_bad",
      data: { object: { ...paid.data.object, metadata: { product: "forever_code" } } },
    };
    const res = await send(bad);
    expect(res.status).toBe(500);
    expect(db.deleted).toContain("evt_bad");
    expect(db.stripeEvents.has("evt_bad")).toBe(false);
  });

  it("rejects an unsigned request", async () => {
    const res = await webhook(new Request("https://app.example/api/stripe/webhook", { method: "POST", body: "{}" }));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/events/forever", () => {
  const post = (body: unknown) =>
    events(
      new Request("https://app.example/api/events/forever", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );

  it("records a view for a signed-in user", async () => {
    const res = await post({ name: "forever_limit_view", variant: "create", path: "/dashboard/new" });
    expect(res.status).toBe(200);
    expect(db.inserts.at(-1)).toMatchObject({
      table: "product_events",
      row: { user_id: "user-1", name: "forever_limit_view", variant: "create", path: "/dashboard/new" },
    });
  });

  it("refuses purchase and refund events from the browser", async () => {
    expect((await post({ name: "forever_purchase" })).status).toBe(400);
    expect((await post({ name: "forever_refund" })).status).toBe(400);
    expect(db.inserts).toHaveLength(0);
  });

  it("requires a signed-in user and drops bad variants and paths", async () => {
    auth.user = null;
    expect((await post({ name: "forever_limit_view" })).status).toBe(401);
    auth.user = { id: "user-1", email: "a@b.co" };
    await post({ name: "forever_limit_view", variant: "<script>", path: "https://evil.example" });
    expect(db.inserts.at(-1)?.row).toMatchObject({ variant: null, path: null });
  });
});
