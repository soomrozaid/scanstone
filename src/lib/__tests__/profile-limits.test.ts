import { describe, expect, it } from "vitest";
import { fetchPlanAndSlots } from "@/lib/profile-limits";

function client(responses: Array<{ data: unknown; error: unknown }>) {
  const selects: string[] = [];
  let i = 0;
  return {
    selects,
    from: () => ({
      select: (cols: string) => {
        selects.push(cols);
        const res = responses[i++] ?? { data: null, error: null };
        return { eq: () => ({ maybeSingle: async () => res }) };
      },
    }),
  };
}

describe("fetchPlanAndSlots", () => {
  it("reads plan and slots", async () => {
    const c = client([{ data: { plan: "free", extra_code_slots: 2 }, error: null }]);
    expect(await fetchPlanAndSlots(c, "u")).toEqual({ plan: "free", extra_code_slots: 2 });
    expect(c.selects).toEqual(["plan, extra_code_slots"]);
  });

  it("falls back to the plan alone if the column does not exist yet", async () => {
    const c = client([
      { data: null, error: { message: "column profiles.extra_code_slots does not exist" } },
      { data: { plan: "pro" }, error: null },
    ]);
    // A Pro account must never be read as Free because of a missing column.
    expect(await fetchPlanAndSlots(c, "u")).toEqual({ plan: "pro", extra_code_slots: 0 });
    expect(c.selects).toEqual(["plan, extra_code_slots", "plan"]);
  });

  it("returns free with 0 slots when there is no profile", async () => {
    const c = client([{ data: null, error: null }]);
    expect(await fetchPlanAndSlots(c, "u")).toEqual({ plan: null, extra_code_slots: 0 });
  });

  it("treats a bad slot value as 0", async () => {
    const c = client([{ data: { plan: "free", extra_code_slots: null }, error: null }]);
    expect((await fetchPlanAndSlots(c, "u")).extra_code_slots).toBe(0);
  });
});
