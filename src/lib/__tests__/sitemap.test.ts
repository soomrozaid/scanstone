import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { docsIn } from "@/lib/content";

describe("sitemap lastmod", () => {
  it("gives every URL a lastModified date that is stable across calls", () => {
    const first = sitemap();
    const second = sitemap();
    expect(first.length).toBeGreaterThan(0);
    for (const [i, entry] of first.entries()) {
      expect(entry.lastModified, entry.url).toBeInstanceOf(Date);
      expect((entry.lastModified as Date).toISOString()).toBe(
        (second[i]!.lastModified as Date).toISOString(),
      );
      expect((entry.lastModified as Date).getTime()).toBeLessThanOrEqual(
        Date.now(),
      );
    }
  });

  it("uses the recorded dates for core pages, not the current time", () => {
    const entries = Object.fromEntries(
      sitemap().map((entry) => [
        new URL(entry.url).pathname,
        (entry.lastModified as Date).toISOString(),
      ]),
    );
    expect(entries["/"]).toBe("2026-11-30T00:00:00.000Z");
    expect(entries["/pricing"]).toBe("2026-11-28T00:00:00.000Z");
    expect(entries["/wifi-qr-code-generator"]).toBe("2026-11-28T00:00:00.000Z");
    expect(entries["/help"]).toBe("2026-11-30T00:00:00.000Z");
    expect(entries["/url-shortener"]).toBe("2026-11-30T00:00:00.000Z");
    expect(entries["/dynamic-qr-code-generator"]).toBe("2026-12-02T00:00:00.000Z");
    expect(entries["/qr-code-that-never-expires"]).toBe("2026-12-05T00:00:00.000Z");
    expect(entries["/qr-code-generator-no-subscription"]).toBe("2026-12-05T00:00:00.000Z");
    expect(entries["/ai"]).toBe("2026-11-28T00:00:00.000Z");
    expect(entries["/privacy"]).toBe("2026-11-28T00:00:00.000Z");
    expect(entries["/terms"]).toBe("2026-11-25T00:00:00.000Z");
  });

  it("keeps blog post lastmod on the registry updated or published date", () => {
    const entries = Object.fromEntries(
      sitemap()
        .filter((entry) => /\/blog\/.+/.test(new URL(entry.url).pathname))
        .map((entry) => [
          new URL(entry.url).pathname,
          (entry.lastModified as Date).toISOString(),
        ]),
    );
    for (const doc of docsIn("blog")) {
      const expected = `${doc.updated ?? doc.date}T00:00:00.000Z`;
      expect(entries[`/blog/${doc.slug}`]).toBe(expected);
    }
  });

  it("sets the blog index lastmod to at least the newest post", () => {
    const newest = docsIn("blog")
      .map((doc) => doc.updated ?? doc.date)
      .reduce((a, b) => (a > b ? a : b));
    const index = sitemap().find(
      (entry) => new URL(entry.url).pathname === "/blog",
    );
    expect((index!.lastModified as Date).toISOString()).toBe(
      `${newest}T00:00:00.000Z`,
    );
  });
});
