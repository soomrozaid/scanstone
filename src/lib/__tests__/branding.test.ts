import { describe, expect, it } from "vitest";
import {
  brandingAllowed,
  hasBranding,
  implicitEye,
  normalizeBranding,
} from "../qr/branding";
import { designFromForm, designSchema } from "../validate";
import { limitsFor, PLANS } from "../plans";

describe("normalizeBranding", () => {
  it("drops none, empty captions, and eyes that match the modules", () => {
    expect(
      normalizeBranding({
        shape: "square",
        eye: "square",
        frame: "none",
        caption: "  ",
      }),
    ).toEqual({});
    expect(normalizeBranding({ shape: "dot", eye: "circle" })).toEqual({});
  });

  it("keeps an eye style that differs from the modules, plus a frame and caption", () => {
    expect(
      normalizeBranding({
        shape: "rounded",
        eye: "square",
        frame: "banner",
        caption: " Scan me ",
      }),
    ).toEqual({ eye: "square", frame: "banner", caption: "Scan me" });
  });
});

describe("brandingAllowed", () => {
  const branded = { frame: "border" as const, caption: "Scan for menu" };

  it("lets Pro save anything valid", () => {
    expect(brandingAllowed({ pro: true, next: branded })).toBe(true);
  });

  it("lets Free save a plain code", () => {
    expect(brandingAllowed({ pro: false, next: { shape: "dot" } })).toBe(true);
    expect(hasBranding({ shape: "dot", eye: "circle" })).toBe(false);
  });

  it("blocks Free from adding branding on create", () => {
    expect(brandingAllowed({ pro: false, next: branded })).toBe(false);
  });

  it("lets Free keep branding they already saved, but not change it", () => {
    expect(brandingAllowed({ pro: false, next: branded, previous: branded })).toBe(
      true,
    );
    expect(
      brandingAllowed({
        pro: false,
        next: { ...branded, caption: "Scan me" },
        previous: branded,
      }),
    ).toBe(false);
  });
});

describe("designSchema", () => {
  it("still defaults to a plain code with no branding keys", () => {
    expect(designSchema.parse({})).toEqual({
      fg: "#1c1917",
      bg: "#ffffff",
      shape: "square",
    });
  });

  it("strips a matching eye and an empty frame from form data", () => {
    const form = new FormData();
    form.set("fg", "#1c1917");
    form.set("bg", "#ffffff");
    form.set("shape", "square");
    form.set("eye", "square");
    form.set("frame", "none");
    form.set("caption", "   ");
    expect(designFromForm(form)).toEqual({
      fg: "#1c1917",
      bg: "#ffffff",
      shape: "square",
    });
  });

  it("keeps a banner and caption", () => {
    const form = new FormData();
    form.set("frame", "banner");
    form.set("caption", "Scan for menu");
    form.set("eye", "circle");
    expect(designFromForm(form)).toMatchObject({
      frame: "banner",
      caption: "Scan for menu",
      eye: "circle",
    });
  });

  it("rejects a caption that is too long or uses symbols we cannot print", () => {
    expect(() => designSchema.parse({ caption: "x".repeat(33) })).toThrow();
    expect(() => designSchema.parse({ caption: "hello 👋" })).toThrow();
  });
});

describe("plans", () => {
  it("keeps colors, shapes and SVG free, and gates branded codes on Pro", () => {
    expect(PLANS.free.svgDownload).toBe(true);
    expect(PLANS.free.brandedCodes).toBe(false);
    expect(PLANS.pro.brandedCodes).toBe(true);
    expect(PLANS.free.customSlugs).toBe(false);
    expect(PLANS.pro.customSlugs).toBe(true);
    expect(PLANS.free.maxCodes).toBe(10);
    expect(limitsFor("pro").brandedCodes).toBe(true);
    expect(limitsFor("pro").customSlugs).toBe(true);
    expect(limitsFor("free").customSlugs).toBe(false);
  });

  it("implicit eyes follow the module shape", () => {
    expect(implicitEye("square")).toBe("square");
    expect(implicitEye("rounded")).toBe("rounded");
    expect(implicitEye("dot")).toBe("circle");
  });
});
