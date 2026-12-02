import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ForeverOffer, ForeverPending, ForeverReady } from "@/components/dashboard/ForeverOffer";

const ID = "11111111-1111-4111-8111-111111111111";
const render = (props: Parameters<typeof ForeverOffer>[0]) =>
  renderToStaticMarkup(createElement(ForeverOffer, props));

describe("Forever code screen", () => {
  it("create: one offer, one button, one quiet Pro line, no table", () => {
    const html = render({ variant: "create", used: 10, extraSlots: 0, over: 0, from: { kind: "new" } });
    expect(html).toContain("Need one more code?");
    expect(html).toContain("You&#x27;ve used all 10 free codes and short links.");
    expect(html).toContain("For $15 USD once");
    expect(html).toContain('action="/api/stripe/forever"');
    expect(html).toContain('name="from" value="new"');
    expect(html).toContain("Add a Forever code, $15");
    expect(html).toContain("14 days");
    expect(html).toContain('href="/account#upgrade"');
    expect(html).toContain("$9 USD a month or $79 USD a year");
    expect(html).toContain("Not now, back to my codes");
    expect(html).not.toMatch(/<table|<th|comparison|Compare/i);
    expect(html).not.toMatch(/[\u2014\u2013]/);
    // exactly one form (one purchase button)
    expect(html.match(/<form/g)).toHaveLength(1);
  });

  it("edit: asks to delete a code or add a slot and returns to the code", () => {
    const html = render({ variant: "edit", used: 12, extraSlots: 1, over: 1, from: { kind: "edit", id: ID } });
    expect(html).toContain("Destinations are locked for now");
    expect(html).toContain(`value="edit:${ID}"`);
    expect(html).toContain("one permanent editable slot");
    expect(html).toContain("Every link keeps working");
  });

  it("capped: no purchase button, points to Pro", () => {
    const html = render({ variant: "capped", used: 13, extraSlots: 3, over: 0, from: { kind: "new" } });
    expect(html).toContain("You&#x27;ve used all your extra codes");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Add a Forever code");
    expect(html).toContain("See Pro");
    expect(html).toContain("Pro raises the limit to 500");
  });

  it("pending and ready banners use plain wording", () => {
    const pending = renderToStaticMarkup(createElement(ForeverPending));
    const ready = renderToStaticMarkup(createElement(ForeverReady));
    expect(pending).toContain("Payment received");
    expect(ready).toContain("Your extra slot is ready");
    expect(pending + ready).not.toMatch(/[\u2014\u2013]/);
  });
});
