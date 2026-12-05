import { describe, expect, it, vi } from "vitest";
import { notifyFirstScan, notifyPlanLimit, type LifecycleDeps } from "../lifecycle";

type Rows = Record<string, Array<Record<string, unknown>>>;

/** A tiny in-memory stand-in for the slice of supabase-js these functions use. */
function fakeAdmin(tables: Rows) {
  const ledger = (tables.lifecycle_emails ??= []);
  return {
    from(table: string) {
      const state: { filters: Array<[string, unknown]>; op: string } = { filters: [], op: "select" };
      const rows = () =>
        (tables[table] ?? []).filter((r) => state.filters.every(([k, v]) => r[k] === v));
      const builder: Record<string, unknown> = {
        select: (_c: string, opts?: { count?: string; head?: boolean }) => {
          state.op = opts?.head ? "count" : "select";
          return builder;
        },
        eq: (k: string, v: unknown) => {
          state.filters.push([k, v]);
          return builder;
        },
        delete: () => {
          state.op = "delete";
          return builder;
        },
        maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
        insert: async (row: Record<string, unknown>) => {
          if (table === "lifecycle_emails") {
            if (ledger.some((r) => r.user_id === row.user_id && r.kind === row.kind)) {
              return { error: { code: "23505" } };
            }
            ledger.push(row);
          }
          return { error: null };
        },
        then: (resolve: (v: unknown) => unknown) => {
          if (state.op === "delete") {
            const keep = (tables[table] ?? []).filter(
              (r) => !state.filters.every(([k, v]) => r[k] === v),
            );
            (tables[table] ??= []).splice(0, tables[table]!.length, ...keep);
            return resolve({ error: null });
          }
          if (state.op === "count") return resolve({ count: rows().length, error: null });
          return resolve({ data: rows(), error: null });
        },
      };
      return builder;
    },
  };
}

function setup(tables: Rows, send = vi.fn().mockResolvedValue(true)) {
  const deps: LifecycleDeps = {
    admin: fakeAdmin(tables),
    appUrl: "https://www.scanstone.ca",
    enabled: () => true,
    send,
  };
  return { deps, send, tables };
}

const codes = (n: number, userId = "u1") =>
  Array.from({ length: n }, (_, i) => ({ id: `c${i}`, user_id: userId, slug: `slug${i}`, name: `Code ${i}`, scan_count: 0 }));

describe("notifyPlanLimit", () => {
  const profile = { id: "u1", email: "a@example.com", plan: "free" };

  it("sends nothing below 8 codes", async () => {
    const { deps, send } = setup({ profiles: [profile], qr_codes: codes(7) });
    await notifyPlanLimit(deps, "u1");
    expect(send).not.toHaveBeenCalled();
  });

  it("sends the 8/10 heads-up once, however many times it is checked", async () => {
    const { deps, send } = setup({ profiles: [profile], qr_codes: codes(8) });
    await notifyPlanLimit(deps, "u1");
    await notifyPlanLimit(deps, "u1");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0]).toMatchObject({ to: "a@example.com", idempotencyKey: "plan_limit_8:u1" });
  });

  it("sends the at-limit email once, and the heads-up at 9 does not repeat", async () => {
    const t: Rows = { profiles: [profile], qr_codes: codes(8) };
    const { deps, send } = setup(t);
    await notifyPlanLimit(deps, "u1");
    t.qr_codes = codes(9);
    await notifyPlanLimit(deps, "u1");
    t.qr_codes = codes(10);
    await notifyPlanLimit(deps, "u1");
    await notifyPlanLimit(deps, "u1");
    expect(send.mock.calls.map((c) => c[0]!.idempotencyKey)).toEqual(["plan_limit_8:u1", "plan_limit_10:u1"]);
  });

  it("does not email Pro users, or users with no email", async () => {
    const pro = setup({ profiles: [{ ...profile, plan: "pro" }], qr_codes: codes(10) });
    await notifyPlanLimit(pro.deps, "u1");
    const noEmail = setup({ profiles: [{ ...profile, email: null }], qr_codes: codes(10) });
    await notifyPlanLimit(noEmail.deps, "u1");
    expect(pro.send).not.toHaveBeenCalled();
    expect(noEmail.send).not.toHaveBeenCalled();
  });

  it("releases the claim when sending fails so a later event can retry", async () => {
    const send = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { deps } = setup({ profiles: [profile], qr_codes: codes(8) }, send);
    await notifyPlanLimit(deps, "u1");
    await notifyPlanLimit(deps, "u1");
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("does nothing when product email is not configured", async () => {
    const { deps, send } = setup({ profiles: [profile], qr_codes: codes(10) });
    await notifyPlanLimit({ ...deps, enabled: () => false }, "u1");
    expect(send).not.toHaveBeenCalled();
  });
});

describe("notifyFirstScan", () => {
  const profile = { id: "u1", email: "a@example.com", plan: "free" };
  const withScans = (counts: number[]) =>
    counts.map((n, i) => ({ id: `c${i}`, user_id: "u1", slug: `slug${i}`, name: `Code ${i}`, scan_count: n }));

  it("emails the owner on their first scan, once", async () => {
    const { deps, send } = setup({ profiles: [profile], qr_codes: withScans([1, 0]) });
    await notifyFirstScan(deps, "c0");
    await notifyFirstScan(deps, "c0");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0].text).toContain("Code 0");
  });

  it("does not email for a second scan, or when other codes were already scanned", async () => {
    const second = setup({ profiles: [profile], qr_codes: withScans([2]) });
    await notifyFirstScan(second.deps, "c0");
    const older = setup({ profiles: [profile], qr_codes: withScans([1, 5]) });
    await notifyFirstScan(older.deps, "c0");
    expect(second.send).not.toHaveBeenCalled();
    expect(older.send).not.toHaveBeenCalled();
  });

  it("ignores guest links with no owner", async () => {
    const { deps, send } = setup({
      profiles: [profile],
      qr_codes: [{ id: "g", user_id: null, slug: "guest1", name: "G", scan_count: 1 }],
    });
    await notifyFirstScan(deps, "g");
    expect(send).not.toHaveBeenCalled();
  });
});

describe("launch offer in product emails", () => {
  const profile = { id: "u1", email: "a@example.com", plan: "free" };
  const promo = (over: Partial<NonNullable<LifecycleDeps["promo"]>> = {}) => ({
    active: () => true,
    optedOut: async () => false,
    offerUrl: "https://www.scanstone.ca/account/upgrade?plan=yearly&offer=launch",
    unsubscribeUrl: (id: string) => `https://www.scanstone.ca/api/email/unsubscribe?u=${id}&t=tok`,
    ...over,
  });
  const scanned = [{ id: "c0", user_id: "u1", slug: "s0", name: "Menu", scan_count: 1 }];

  it("adds the offer, sender address and unsubscribe link, with a List-Unsubscribe URL", async () => {
    const { deps, send } = setup({ profiles: [profile], qr_codes: scanned });
    await notifyFirstScan({ ...deps, promo: promo() }, "c0");
    const sent = send.mock.calls[0]![0];
    expect(sent.text).toContain("$59 USD for your first year");
    expect(sent.text).toContain("then $79 USD/year unless you cancel");
    expect(sent.text).toContain("offer=launch");
    expect(sent.text).toContain("/api/email/unsubscribe?u=u1&t=tok");
    expect(sent.text).toContain("Collider, 15 Innovation Blvd #230, Saskatoon");
    expect(sent.listUnsubscribeUrl).toContain("/api/email/unsubscribe?u=u1");
  });

  it("leaves the offer out after the offer ends, when opted out, or when opt-out cannot be read", async () => {
    for (const p of [
      promo({ active: () => false }),
      promo({ optedOut: async () => true }),
      promo({ optedOut: async () => { throw new Error("db down"); } }),
    ]) {
      const { deps, send } = setup({ profiles: [profile], qr_codes: scanned });
      await notifyFirstScan({ ...deps, promo: p }, "c0");
      const sent = send.mock.calls[0]![0];
      expect(sent.text).not.toContain("launch offer");
      expect(sent.text).not.toContain("offer=launch");
      expect(sent.listUnsubscribeUrl).toBeUndefined();
      expect(sent.text).toContain("Collider, 15 Innovation Blvd #230, Saskatoon");
    }
  });

  it("puts the offer on the at-limit email too", async () => {
    const { deps, send } = setup({ profiles: [profile], qr_codes: codes(10) });
    await notifyPlanLimit({ ...deps, promo: promo() }, "u1");
    expect(send.mock.calls[0]![0].text).toContain("offer=launch");
  });
});
