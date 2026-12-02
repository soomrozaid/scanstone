import { describe, expect, it } from "vitest";
import {
  CUSTOM_SLUG_HINT,
  CUSTOM_SLUG_PRO_ERROR,
  CUSTOM_SLUG_PRO_HINT,
  customSlugAllowed,
  RESERVED_SLUGS,
  SLUG_PATTERN,
  validateCustomSlug,
} from "../slug";
import { PLANS } from "../plans";
import { insertRedirect, type RedirectDb } from "../insert-redirect";

function ok(raw: unknown) {
  const r = validateCustomSlug(raw);
  if (!r.ok) throw new Error(`expected ok, got: ${r.error}`);
  return r.slug;
}
function err(raw: unknown) {
  const r = validateCustomSlug(raw);
  if (r.ok) throw new Error(`expected error, got slug ${r.slug}`);
  return r.error;
}

describe("validateCustomSlug", () => {
  it("treats blank as 'generate a random one'", () => {
    expect(ok("")).toBeNull();
    expect(ok("   ")).toBeNull();
    expect(ok(null)).toBeNull();
    expect(ok(undefined)).toBeNull();
  });

  it("accepts good endings and normalises case and spacing", () => {
    expect(ok("menu")).toBe("menu");
    expect(ok("  MeNu  ")).toBe("menu");
    expect(ok("summer2")).toBe("summer2");
    expect(ok("a".repeat(16))).toBe("a".repeat(16));
  });

  it("accepts a pasted short URL", () => {
    expect(ok("scst.one/menu")).toBe("menu");
    expect(ok("https://scst.one/menu")).toBe("menu");
  });

  it("enforces 4 to 16 characters", () => {
    expect(err("abc")).toMatch(/at least 4/);
    expect(err("a".repeat(17))).toMatch(/up to 16/);
  });

  it("rejects symbols, spaces and dashes", () => {
    expect(err("my-menu")).toMatch(/letters and numbers only/);
    expect(err("my menu")).toMatch(/letters and numbers only/);
    expect(err("menu!")).toMatch(/letters and numbers only/);
    expect(err("café")).toMatch(/letters and numbers only/);
  });

  it("names the ambiguous characters it rejects", () => {
    expect(err("hours")).toMatch(/"o"/);
    expect(err("pizza1")).toMatch(/"1"/);
    expect(err("lilo")).toMatch(/"l", "i", "o"/);
    expect(err("room0")).toMatch(/"o", "0"/);
  });

  it("rejects reserved words, in any case", () => {
    expect(err("terms")).toMatch(/kept for Scanstone/);
    expect(err("STATUS")).toMatch(/kept for Scanstone/);
    expect(err("scst")).toMatch(/kept for Scanstone/);
  });

  it("only returns values the database check constraint accepts", () => {
    for (const s of ["menu", "summer2", "x2y3", "a".repeat(16)]) {
      expect(ok(s)).toMatch(SLUG_PATTERN);
    }
  });

  it("mentions the allowed characters in the hint", () => {
    expect(CUSTOM_SLUG_HINT).toMatch(/4 to 16/);
    expect(CUSTOM_SLUG_HINT).toMatch(/0, 1, i, l or o/);
  });
});

describe("reserved words", () => {
  it("covers the system and sensitive routes", () => {
    for (const w of [
      "admin", "login", "signup", "pricing", "blog", "help", "docs",
      "support", "account", "dashboard", "terms", "privacy", "about",
      "status", "health", "oauth", "well", "robots", "sitemap", "api",
    ]) {
      expect(RESERVED_SLUGS.has(w), w).toBe(true);
    }
  });
  it("is all lowercase with no spaces", () => {
    for (const w of RESERVED_SLUGS) expect(w).toMatch(/^[a-z0-9]+$/);
  });
  it("blocks every reserved word that the database would otherwise allow", () => {
    for (const w of RESERVED_SLUGS) {
      if (SLUG_PATTERN.test(w)) expect(validateCustomSlug(w).ok, w).toBe(false);
    }
  });
});

function fakeDb(script: Array<{ id?: string; code?: string }>) {
  const rows: Array<Record<string, unknown>> = [];
  let i = 0;
  const db: RedirectDb = {
    from: () => ({
      insert: (row) => {
        rows.push(row);
        const step = script[Math.min(i++, script.length - 1)]!;
        return {
          select: () => ({
            single: async () =>
              step.id
                ? { data: { id: step.id }, error: null }
                : { data: null, error: { code: step.code } },
          }),
        };
      },
    }),
  };
  return { db, rows };
}

describe("insertRedirect uniqueness handling", () => {
  it("inserts a custom slug as given", async () => {
    const { db, rows } = fakeDb([{ id: "abc" }]);
    const r = await insertRedirect(db, { name: "n" }, "menu");
    expect(r).toEqual({ ok: true, id: "abc" });
    expect(rows).toEqual([{ name: "n", slug: "menu" }]);
  });

  it("reports 'taken' for a custom slug on a unique violation, without retrying", async () => {
    const { db, rows } = fakeDb([{ code: "23505" }, { id: "abc" }]);
    const r = await insertRedirect(db, {}, "menu");
    expect(r).toEqual({ ok: false, reason: "taken" });
    expect(rows).toHaveLength(1);
  });

  it("does not call other database errors 'taken'", async () => {
    const { db } = fakeDb([{ code: "42501" }]);
    const r = await insertRedirect(db, {}, "menu");
    expect(r).toEqual({ ok: false, reason: "failed", dbCode: "42501" });
  });

  it("retries random slugs on collision", async () => {
    const { db, rows } = fakeDb([{ code: "23505" }, { code: "23505" }, { id: "z" }]);
    let n = 0;
    const r = await insertRedirect(db, {}, null, () => `rand${n++}`);
    expect(r).toEqual({ ok: true, id: "z" });
    expect(rows.map((x) => x.slug)).toEqual(["rand0", "rand1", "rand2"]);
  });

  it("gives up after three random collisions", async () => {
    const { db, rows } = fakeDb([{ code: "23505" }]);
    const r = await insertRedirect(db, {}, null, () => "aaaa");
    expect(r).toEqual({ ok: false, reason: "failed" });
    expect(rows).toHaveLength(3);
  });
});

describe("custom slug plan gating", () => {
  it("is a Pro entitlement, and Free still gets random endings", () => {
    expect(PLANS.pro.customSlugs).toBe(true);
    expect(PLANS.free.customSlugs).toBe(false);
    expect(customSlugAllowed(PLANS.pro.customSlugs, "menu")).toBe(true);
    expect(customSlugAllowed(PLANS.free.customSlugs, "menu")).toBe(false);
    expect(customSlugAllowed(PLANS.free.customSlugs, null)).toBe(true);
    expect(customSlugAllowed(PLANS.pro.customSlugs, null)).toBe(true);
  });

  it("tells a Free account to upgrade, without breaking existing links", () => {
    expect(CUSTOM_SLUG_PRO_ERROR).toMatch(/part of Pro/);
    expect(CUSTOM_SLUG_PRO_ERROR).toMatch(/existing links keep working/);
    expect(CUSTOM_SLUG_PRO_HINT).toMatch(/part of Pro/);
    expect(CUSTOM_SLUG_PRO_HINT).toMatch(/random 8 character ending/);
  });
});
