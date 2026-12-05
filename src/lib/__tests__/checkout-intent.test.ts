import { describe, expect, it } from "vitest";
import {
  authCallbackUrl,
  parseProInterval,
  parseProOffer,
  postAuthPath,
  safeNextPath,
  upgradePath,
} from "../checkout-intent";

describe("parseProInterval", () => {
  it("accepts only the allowlisted intervals", () => {
    expect(parseProInterval("monthly")).toBe("monthly");
    expect(parseProInterval("yearly")).toBe("yearly");
  });
  it("rejects everything else", () => {
    for (const v of [
      "",
      "Monthly",
      "weekly",
      "pro",
      "yearly ",
      null,
      undefined,
      1,
      ["yearly"],
    ]) {
      expect(parseProInterval(v)).toBeNull();
    }
  });
});

describe("safeNextPath", () => {
  it("keeps same-site paths with query strings", () => {
    expect(safeNextPath("/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/account/upgrade?plan=yearly")).toBe(
      "/account/upgrade?plan=yearly",
    );
  });
  it("blocks open redirects", () => {
    for (const v of [
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "\\\\evil.com",
      "/%0a//evil.com".replace("%0a", "\n"),
      "javascript:alert(1)",
      "evil.com",
      "",
      null,
      undefined,
    ]) {
      expect(safeNextPath(v)).toBe("/dashboard");
    }
  });
  it("uses the given fallback", () => {
    expect(safeNextPath("//x", "/account")).toBe("/account");
  });
});

describe("postAuthPath", () => {
  it("sends a valid Pro choice to the upgrade page", () => {
    expect(postAuthPath("yearly", "/dashboard")).toBe(upgradePath("yearly"));
    expect(postAuthPath("monthly", null)).toBe("/account/upgrade?plan=monthly");
  });
  it("ignores a bad plan and falls back to a safe next", () => {
    expect(postAuthPath("free", "/dashboard/new")).toBe("/dashboard/new");
    expect(postAuthPath("https://evil.com", "//evil.com")).toBe("/dashboard");
  });
});

describe("authCallbackUrl", () => {
  it("encodes the next path", () => {
    expect(
      authCallbackUrl(
        "https://www.scanstone.ca/",
        "/account/upgrade?plan=yearly",
      ),
    ).toBe(
      "https://www.scanstone.ca/auth/callback?next=%2Faccount%2Fupgrade%3Fplan%3Dyearly",
    );
  });
  it("never embeds an unsafe next", () => {
    expect(authCallbackUrl("https://www.scanstone.ca", "//evil.com")).toBe(
      "https://www.scanstone.ca/auth/callback?next=%2Fdashboard",
    );
  });
});

describe("parseProOffer", () => {
  it("accepts only the launch offer, and only with the yearly plan", () => {
    expect(parseProOffer("yearly", "launch")).toBe("launch");
    expect(parseProOffer("monthly", "launch")).toBeNull();
    expect(parseProOffer(null, "launch")).toBeNull();
  });
  it("rejects anything else", () => {
    for (const v of [
      "",
      "Launch",
      "launch ",
      "LAUNCH59",
      "https://evil.com",
      "//evil.com",
      "launch&plan=monthly",
      null,
      undefined,
      1,
      ["launch"],
    ]) {
      expect(parseProOffer("yearly", v)).toBeNull();
    }
  });
});

describe("upgradePath with an offer", () => {
  it("adds the offer only when one is given", () => {
    expect(upgradePath("yearly", "launch")).toBe(
      "/account/upgrade?plan=yearly&offer=launch",
    );
    expect(upgradePath("yearly")).toBe("/account/upgrade?plan=yearly");
    expect(upgradePath("monthly", null)).toBe("/account/upgrade?plan=monthly");
  });
});

describe("postAuthPath with an offer", () => {
  it("keeps the launch offer for yearly after signup or login", () => {
    expect(postAuthPath("yearly", null, "launch")).toBe(
      "/account/upgrade?plan=yearly&offer=launch",
    );
    expect(postAuthPath("yearly", "/dashboard", "launch")).toBe(
      "/account/upgrade?plan=yearly&offer=launch",
    );
  });
  it("drops the offer for monthly and for unknown values", () => {
    expect(postAuthPath("monthly", null, "launch")).toBe(
      "/account/upgrade?plan=monthly",
    );
    expect(postAuthPath("yearly", null, "https://evil.com")).toBe(
      "/account/upgrade?plan=yearly",
    );
  });
  it("ignores the offer when there is no Pro choice", () => {
    expect(postAuthPath(null, "/dashboard/new", "launch")).toBe(
      "/dashboard/new",
    );
    expect(postAuthPath("free", "//evil.com", "launch")).toBe("/dashboard");
  });
  it("survives the email-confirmation callback URL", () => {
    const dest = postAuthPath("yearly", null, "launch");
    expect(authCallbackUrl("https://www.scanstone.ca", dest)).toBe(
      "https://www.scanstone.ca/auth/callback?next=%2Faccount%2Fupgrade%3Fplan%3Dyearly%26offer%3Dlaunch",
    );
  });
  it("keeps a next that already carries the offer (older links)", () => {
    expect(
      postAuthPath(null, "/account/upgrade?plan=yearly&offer=launch"),
    ).toBe("/account/upgrade?plan=yearly&offer=launch");
  });
});
