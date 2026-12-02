import { describe, expect, it } from "vitest";
import { bucketByDay, type ScanRow } from "../analytics";
import { PLANS, visibleHistoryDays } from "../plans";

function row(scanned_at: string): ScanRow {
  return { scanned_at, country: null, device: null, os: null, referer: null };
}

describe("visibleHistoryDays", () => {
  it("returns the finite free window and a 365-day chart window for Pro", () => {
    expect(visibleHistoryDays(PLANS.free.historyDays)).toBe(365);
    expect(visibleHistoryDays(PLANS.pro.historyDays)).toBe(365);
  });
});

describe("bucketByDay", () => {
  it("includes a scan from 40 days ago in a 365-day window", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const series = bucketByDay(
      [
        row("2026-12-01T10:00:00Z"),
        row("2026-10-22T10:00:00Z"),
      ],
      365,
      now,
    );
    expect(series.days).toHaveLength(365);
    expect(series.days[0]?.date).toBe("2025-12-02");
    expect(series.days.at(-1)?.date).toBe("2026-12-01");
    expect(series.days.find((d) => d.date === "2026-10-22")?.count).toBe(1);
    expect(series.days.find((d) => d.date === "2026-12-01")?.count).toBe(1);
    expect(series.total).toBe(2);
  });

  it("omits a 40-day-old scan from a 30-day window", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const series = bucketByDay(
      [row("2026-10-22T10:00:00Z"), row("2026-12-01T10:00:00Z")],
      30,
      now,
    );
    expect(series.days).toHaveLength(30);
    expect(series.days.find((d) => d.date === "2026-10-22")).toBeUndefined();
    expect(series.days.find((d) => d.date === "2026-12-01")?.count).toBe(1);
  });
});
