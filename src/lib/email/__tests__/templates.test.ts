import { describe, expect, it } from "vitest";
import { PLANS, PRICING } from "@/lib/plans";
import {
  escapeHtml,
  firstScanEmail,
  planLimit10Email,
  planLimit8Email,
} from "../templates";

const appUrl = "https://www.scanstone.ca";
const all = () => [
  planLimit8Email({ appUrl }),
  planLimit10Email({ appUrl }),
  firstScanEmail({ appUrl, codeId: "abc", codeName: "Menu", shortUrl: "scst.one/menu" }),
];

describe("product email copy", () => {
  it("never uses em dashes or en dashes", () => {
    for (const e of all()) {
      for (const part of [e.subject, e.text, e.html]) expect(part).not.toMatch(/[\u2013\u2014]/);
    }
  });

  it("states the current free and Pro facts from plans.ts", () => {
    expect(PLANS.free.maxCodes).toBe(10);
    expect(PLANS.free.historyDays).toBe(365);
    const eight = planLimit8Email({ appUrl });
    expect(eight.subject).toBe("You've used 8 of your 10 free codes");
    expect(eight.text).toContain("2 are left");
    expect(eight.text).toContain("never expires");
    expect(eight.text).toContain("1 year of scan history");
    const ten = planLimit10Email({ appUrl });
    expect(ten.text).toContain(PRICING.monthly.label);
    expect(ten.text).toContain(PRICING.yearly.label);
    expect(ten.text).toContain("up to 500 codes");
    expect(ten.text).toContain(`${appUrl}/pricing`);
  });

  it("escapes the code name in HTML and links to the code page", () => {
    const e = firstScanEmail({
      appUrl,
      codeId: "id-1",
      codeName: `<script>"x"</script>`,
      shortUrl: "scst.one/menu",
    });
    expect(e.html).not.toContain("<script>");
    expect(e.html).toContain("&lt;script&gt;");
    expect(e.text).toContain(`${appUrl}/dashboard/codes/id-1`);
  });

  it("always carries the sender identity and mailing address", () => {
    for (const e of all()) {
      expect(e.text).toContain("Scanstone, Collider, 15 Innovation Blvd #230, Saskatoon, SK, Canada");
      expect(e.html).toContain("15 Innovation Blvd #230");
    }
  });

  it("shows the offer only together with an unsubscribe link", () => {
    const offerUrl = "https://www.scanstone.ca/account/upgrade?plan=yearly&offer=launch";
    const without = planLimit10Email({ appUrl, offerUrl });
    expect(without.text).not.toContain("offer=launch");
    const full = planLimit10Email({ appUrl, offerUrl, unsubscribeUrl: "https://www.scanstone.ca/api/email/unsubscribe?u=1&t=2" });
    expect(full.text).toContain("offer=launch");
    expect(full.text).toContain("Stop offers like this");
    expect(full.subject).toBe("You've used all 10 free codes");
  });

  it("escapeHtml handles the five special characters", () => {
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });
});
