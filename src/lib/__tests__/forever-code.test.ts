import { describe, expect, it } from "vitest";
import { FOREVER_CODE, PLANS, limitsFor } from "@/lib/plans";
import {
  FOREVER_CHECKOUT_MESSAGE,
  FOREVER_COPY,
  clampExtraSlots,
  foreverCappedBody,
  foreverCreateBody,
  foreverEditBody,
  foreverOffer,
  foreverReturnPath,
  foreverSlotsRemaining,
  isClientEventName,
  isForeverCodeEnabled,
  isForeverVariant,
  normalizeForeverPriceId,
  parseForeverReturn,
} from "@/lib/forever-code";

const ID = "11111111-1111-4111-8111-111111111111";

describe("Forever code constants", () => {
  it("is $15 USD, 3 per account, and the free cap is still 10", () => {
    expect(FOREVER_CODE.amount).toBe(15);
    expect(FOREVER_CODE.currency).toBe("USD");
    expect(FOREVER_CODE.maxPerAccount).toBe(3);
    expect(PLANS.free.maxCodes).toBe(10);
    expect(PLANS.pro.maxCodes).toBe(500);
  });

  it("keeps the other free and Pro features intact", () => {
    expect(PLANS.free.historyDays).toBe(365);
    expect(PLANS.free.svgDownload).toBe(true);
    expect(PLANS.free.csvExport).toBe(false);
    expect(PLANS.free.brandedCodes).toBe(false);
    expect(PLANS.pro.historyDays).toBe(Infinity);
    expect(PLANS.pro.csvExport).toBe(true);
    expect(PLANS.pro.brandedCodes).toBe(true);
  });
});

describe("limitsFor with extra slots", () => {
  it("adds bought slots to the free cap only", () => {
    expect(limitsFor("free", 0).maxCodes).toBe(10);
    expect(limitsFor("free", 1).maxCodes).toBe(11);
    expect(limitsFor("free", 2).maxCodes).toBe(12);
    expect(limitsFor("free", 3).maxCodes).toBe(13);
  });

  it("never goes past 3 extra slots, even if the database says more", () => {
    expect(limitsFor("free", 4).maxCodes).toBe(13);
    expect(limitsFor("free", 99).maxCodes).toBe(13);
  });

  it("treats junk and negative values as zero", () => {
    expect(limitsFor("free", -2).maxCodes).toBe(10);
    expect(limitsFor("free", Number.NaN).maxCodes).toBe(10);
    expect(limitsFor("free", null).maxCodes).toBe(10);
    expect(limitsFor("free", undefined).maxCodes).toBe(10);
    expect(limitsFor("free", 1.9).maxCodes).toBe(11);
  });

  it("ignores extra slots on Pro", () => {
    expect(limitsFor("pro", 3).maxCodes).toBe(500);
    expect(limitsFor("pro").maxCodes).toBe(500);
  });

  it("keeps every other free entitlement when slots are added", () => {
    const l = limitsFor("free", 2);
    expect(l.historyDays).toBe(365);
    expect(l.svgDownload).toBe(true);
    expect(l.csvExport).toBe(false);
    expect(l.brandedCodes).toBe(false);
  });

  it("does not change the shared PLANS object", () => {
    limitsFor("free", 3);
    expect(PLANS.free.maxCodes).toBe(10);
  });

  it("keeps calling it with just a plan working", () => {
    expect(limitsFor("free").maxCodes).toBe(10);
    expect(limitsFor(null).maxCodes).toBe(10);
    expect(limitsFor("whatever").maxCodes).toBe(10);
  });
});

describe("slot arithmetic", () => {
  it("clamps and counts what is left", () => {
    expect(clampExtraSlots(2)).toBe(2);
    expect(clampExtraSlots(7)).toBe(3);
    expect(clampExtraSlots(-1)).toBe(0);
    expect(foreverSlotsRemaining(0)).toBe(3);
    expect(foreverSlotsRemaining(1)).toBe(2);
    expect(foreverSlotsRemaining(3)).toBe(0);
    expect(foreverSlotsRemaining(null)).toBe(3);
  });
});

describe("switched on and off by the price id", () => {
  it("is off when the price id is unset, empty or not a price id", () => {
    expect(isForeverCodeEnabled(undefined)).toBe(false);
    expect(isForeverCodeEnabled(null)).toBe(false);
    expect(isForeverCodeEnabled("")).toBe(false);
    expect(isForeverCodeEnabled("   ")).toBe(false);
    expect(isForeverCodeEnabled("prod_123")).toBe(false);
    expect(isForeverCodeEnabled("price_")).toBe(false);
  });

  it("is on for a real looking price id", () => {
    expect(isForeverCodeEnabled("price_1Abc")).toBe(true);
    expect(normalizeForeverPriceId(" price_1Abc ")).toBe("price_1Abc");
  });
});

describe("foreverOffer: when the screen shows", () => {
  const on = (over: Partial<Parameters<typeof foreverOffer>[0]>) =>
    foreverOffer({
      plan: "free",
      extraSlots: 0,
      used: 0,
      action: "create",
      enabled: true,
      ...over,
    });

  it("create: not shown under the cap", () => {
    expect(on({ used: 0 }).show).toBe(false);
    expect(on({ used: 9 }).show).toBe(false);
  });

  it("create: shown at the cap of 10 and above", () => {
    const at = on({ used: 10 });
    expect(at).toMatchObject({ show: true, variant: "create", canBuy: true, cap: 10, over: 0 });
    expect(on({ used: 11 }).show).toBe(true);
  });

  it("create: the cap moves with bought slots (10 + extra)", () => {
    expect(on({ extraSlots: 1, used: 10 }).show).toBe(false);
    expect(on({ extraSlots: 1, used: 11 })).toMatchObject({ show: true, cap: 11, variant: "create" });
    expect(on({ extraSlots: 2, used: 11 }).show).toBe(false);
    expect(on({ extraSlots: 2, used: 12 }).show).toBe(true);
  });

  it("edit: editing at or under 10 stays free", () => {
    expect(on({ action: "edit", used: 3 }).show).toBe(false);
    expect(on({ action: "edit", used: 10 }).show).toBe(false);
  });

  it("edit: shown only when over the cap", () => {
    expect(on({ action: "edit", used: 11 })).toMatchObject({
      show: true,
      variant: "edit",
      canBuy: true,
      over: 1,
    });
    expect(on({ action: "edit", extraSlots: 1, used: 11 }).show).toBe(false);
    expect(on({ action: "edit", extraSlots: 1, used: 12 }).show).toBe(true);
  });

  it("edit: no purchase can help when the account is too far over", () => {
    // Over by 4 with 3 slots left: even buying all 3 would not unlock editing.
    const far = on({ action: "edit", used: 14 });
    expect(far).toMatchObject({ show: true, variant: "capped", canBuy: false, over: 4 });
    // Over by 3 with 3 slots left: buying all 3 gets them back to the cap.
    expect(on({ action: "edit", used: 13 })).toMatchObject({ variant: "edit", canBuy: true });
  });

  it("capped: after 3 Forever codes the screen no longer sells", () => {
    const create = on({ extraSlots: 3, used: 13 });
    expect(create).toMatchObject({ show: true, variant: "capped", canBuy: false, cap: 13 });
    const edit = on({ action: "edit", extraSlots: 3, used: 14 });
    expect(edit).toMatchObject({ show: true, variant: "capped", canBuy: false });
    // Editing at the cap of 13 is still free.
    expect(on({ action: "edit", extraSlots: 3, used: 13 }).show).toBe(false);
  });

  it("never shows for Pro", () => {
    expect(on({ plan: "pro", used: 500 }).show).toBe(false);
    expect(on({ plan: "pro", used: 11, action: "edit" }).show).toBe(false);
  });

  it("is off when the price id is not set", () => {
    expect(on({ enabled: false, used: 10 }).show).toBe(false);
    expect(on({ enabled: false, used: 12, action: "edit" }).show).toBe(false);
  });

  it("reads junk slot values as zero", () => {
    expect(on({ extraSlots: null, used: 10 })).toMatchObject({ show: true, cap: 10 });
    expect(on({ extraSlots: -4, used: 10 })).toMatchObject({ show: true, cap: 10 });
    expect(on({ extraSlots: 50, used: 13 })).toMatchObject({ variant: "capped", cap: 13 });
  });
});

describe("where Checkout returns the buyer", () => {
  it("only accepts known screens", () => {
    expect(parseForeverReturn("new")).toEqual({ kind: "new" });
    expect(parseForeverReturn("shorten")).toEqual({ kind: "shorten" });
    expect(parseForeverReturn(`edit:${ID}`)).toEqual({ kind: "edit", id: ID });
  });

  it("falls back to the new code screen for anything else", () => {
    expect(parseForeverReturn("edit:not-a-uuid")).toEqual({ kind: "new" });
    expect(parseForeverReturn("//evil.example")).toEqual({ kind: "new" });
    expect(parseForeverReturn("https://evil.example")).toEqual({ kind: "new" });
    expect(parseForeverReturn(null)).toEqual({ kind: "new" });
    expect(parseForeverReturn(undefined)).toEqual({ kind: "new" });
    expect(parseForeverReturn(`edit:${ID}/../../x`)).toEqual({ kind: "new" });
  });

  it("maps to same-site paths", () => {
    expect(foreverReturnPath({ kind: "new" })).toBe("/dashboard/new");
    expect(foreverReturnPath({ kind: "shorten" })).toBe("/dashboard/shorten");
    expect(foreverReturnPath({ kind: "edit", id: ID })).toBe(`/dashboard/codes/${ID}`);
  });
});

describe("browser events", () => {
  it("accepts only the two client event names", () => {
    expect(isClientEventName("forever_limit_view")).toBe(true);
    expect(isClientEventName("pro_checkout_from_limit_click")).toBe(true);
    // Purchases and refunds must come from the webhook, never the browser.
    expect(isClientEventName("forever_purchase")).toBe(false);
    expect(isClientEventName("forever_refund")).toBe(false);
    expect(isClientEventName("anything")).toBe(false);
    expect(isClientEventName(null)).toBe(false);
  });

  it("accepts known variants", () => {
    expect(isForeverVariant("create")).toBe(true);
    expect(isForeverVariant("edit")).toBe(true);
    expect(isForeverVariant("capped")).toBe(true);
    expect(isForeverVariant("other")).toBe(false);
  });
});

describe("copy", () => {
  const all = [
    ...Object.values(FOREVER_COPY),
    FOREVER_CHECKOUT_MESSAGE,
    foreverCreateBody(10, 0),
    foreverCreateBody(11, 1),
    foreverEditBody(1),
    foreverEditBody(3),
    foreverCappedBody(13),
  ];

  it("has no em dashes or en dashes", () => {
    for (const text of all) {
      expect(text).not.toMatch(/[\u2014\u2013]/);
    }
  });

  it("states the price, the one-time nature and the 14-day refund", () => {
    expect(FOREVER_COPY.button).toBe("Add a Forever code, $15");
    expect(FOREVER_COPY.offer).toContain("$15 USD once");
    expect(FOREVER_COPY.offer).toContain("No subscription");
    expect(FOREVER_COPY.refundLine).toContain("14 days");
    expect(FOREVER_COPY.refundLine).toContain("5 to 10 business days");
    expect(FOREVER_CHECKOUT_MESSAGE).toContain("14 days");
  });

  it("has one quiet Pro line with the real prices and no plan table", () => {
    const line = FOREVER_COPY.proLead + FOREVER_COPY.proLink + FOREVER_COPY.proTail;
    expect(line).toContain("$9 USD a month");
    expect(line).toContain("$79 USD a year");
    expect(line).toContain("500 codes");
  });

  it("changes the wording once slots have been bought", () => {
    expect(foreverCreateBody(10, 0)).toContain("all 10 free codes and short links");
    expect(foreverCreateBody(11, 1)).toContain("all 11 codes and short links on your account");
  });
});
