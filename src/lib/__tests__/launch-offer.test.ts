import { describe, expect, it } from "vitest";
import {
  isLaunchOfferValue,
  launchOfferActive,
  launchOfferPath,
  launchOfferTerms,
  LAUNCH_FIRST_YEAR_USD,
} from "../launch-offer";

describe("launch offer", () => {
  it("is $59 for the first year against a $79 list price", () => {
    expect(LAUNCH_FIRST_YEAR_USD).toBe(59);
    expect(launchOfferTerms()).toContain("$59 USD for your first year");
    expect(launchOfferTerms()).toContain("then $79 USD/year unless you cancel");
    expect(launchOfferTerms()).not.toMatch(/[\u2013\u2014]/);
  });

  it("runs through the end of Dec 31, 2026 in Saskatchewan and then stops", () => {
    expect(launchOfferActive(new Date("2026-12-05T10:00:00Z"))).toBe(true);
    expect(launchOfferActive(new Date("2027-01-01T05:59:59Z"))).toBe(true);
    expect(launchOfferActive(new Date("2027-01-01T06:00:00Z"))).toBe(false);
  });

  it("links to the yearly upgrade page with the offer flag", () => {
    expect(launchOfferPath()).toBe("/account/upgrade?plan=yearly&offer=launch");
    expect(isLaunchOfferValue("launch")).toBe(true);
    expect(isLaunchOfferValue("other")).toBe(false);
    expect(isLaunchOfferValue(null)).toBe(false);
  });
});
