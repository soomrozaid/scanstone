import { describe, expect, it } from "vitest";
import { decideRedirect, UNAVAILABLE_PATH } from "../custom-domain/resolve";
import {
  findCodeBySlug,
  findCodeBySlugForOwner,
  findVerifiedCustomDomain,
} from "../custom-domain/lookup";

const APP = "https://www.scanstone.ca";
const OWNER = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const live = {
  id: "11111111-1111-1111-1111-111111111111",
  destination_url: "https://example.com/menu",
  user_id: OWNER,
  disabled_at: null,
};
const disabled = { ...live, disabled_at: "2026-11-20T00:00:00Z" };
const guest = { ...live, user_id: null };

type Reply = { data: unknown; error: { message: string } | null } | Error;

/** Minimal stand-in for the Supabase query chain the lookups use. */
function fakeAdmin(replies: Reply[]) {
  const calls: Array<{ table: string; columns: string; eqs: Array<[string, unknown]> }> = [];
  const admin = {
    from(table: string) {
      const call = { table, columns: "", eqs: [] as Array<[string, unknown]> };
      calls.push(call);
      const chain = {
        select(c: string) {
          call.columns = c;
          return chain;
        },
        eq(k: string, v: unknown) {
          call.eqs.push([k, v]);
          return chain;
        },
        abortSignal() {
          return chain;
        },
        maybeSingle() {
          return chain;
        },
        retry() {
          const next = replies.shift() ?? { data: null, error: null };
          return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
        },
      };
      return chain;
    },
  };
  return { admin: admin as never, calls };
}

describe("disabled_at on every host (rebased onto main)", () => {
  it("sends a disabled slug on scst.one to /link-unavailable", () => {
    expect(
      decideRedirect({ slug: "abcdefgh", hostKind: "short", code: disabled, appUrl: APP }),
    ).toEqual({ type: "unavailable", status: 302, location: `${APP}${UNAVAILABLE_PATH}` });
  });

  it("sends a disabled slug on the app host to /link-unavailable", () => {
    expect(
      decideRedirect({ slug: "abcdefgh", hostKind: "platform", code: disabled, appUrl: APP }),
    ).toMatchObject({ type: "unavailable" });
  });

  it("sends the owner's disabled slug on a custom host to /link-unavailable", () => {
    expect(
      decideRedirect({
        slug: "abcdefgh",
        hostKind: "custom",
        domainOwnerId: OWNER,
        code: disabled,
        appUrl: APP,
      }),
    ).toMatchObject({ type: "unavailable", location: `${APP}/link-unavailable` });
  });

  it("still 302s a live slug with no disabled_at", () => {
    expect(
      decideRedirect({ slug: "abcdefgh", hostKind: "short", code: live, appUrl: APP }),
    ).toMatchObject({ type: "found", location: live.destination_url });
  });

  it("redirects an unclaimed guest link on scst.one, but never on a custom host", () => {
    expect(
      decideRedirect({ slug: "abcdefgh", hostKind: "short", code: guest, appUrl: APP }),
    ).toMatchObject({ type: "found" });
    expect(
      decideRedirect({
        slug: "abcdefgh",
        hostKind: "custom",
        domainOwnerId: OWNER,
        code: guest,
        appUrl: APP,
      }),
    ).toEqual({ type: "not-found", status: 404 });
  });
});

describe("slug lookups keep main's retry and legacy fallback", () => {
  it("retries once after an error and returns the row", async () => {
    const { admin, calls } = fakeAdmin([
      { data: null, error: { message: "timeout" } },
      { data: live, error: null },
    ]);
    expect(await findCodeBySlug(admin, "abcdefgh")).toEqual(live);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.columns).toContain("disabled_at");
  });

  it("treats no row as missing without retrying", async () => {
    const { admin, calls } = fakeAdmin([{ data: null, error: null }]);
    expect(await findCodeBySlug(admin, "abcdefgh")).toBeNull();
    expect(calls).toHaveLength(1);
  });

  it("falls back to the legacy select if disabled_at is not there yet", async () => {
    const { admin, calls } = fakeAdmin([
      { data: null, error: { message: "column disabled_at does not exist" } },
      { data: null, error: { message: "column disabled_at does not exist" } },
      { data: { id: live.id, destination_url: live.destination_url, user_id: OWNER }, error: null },
    ]);
    expect(await findCodeBySlug(admin, "abcdefgh")).toEqual(live);
    expect(calls[2]!.columns).not.toContain("disabled_at");
  });

  it("reports error (not missing) when the database stays down", async () => {
    const { admin } = fakeAdmin([
      new Error("fetch failed"),
      new Error("fetch failed"),
      new Error("fetch failed"),
      new Error("fetch failed"),
    ]);
    expect(await findCodeBySlug(admin, "abcdefgh")).toBe("error");
  });

  it("scopes custom-host lookups to the domain owner", async () => {
    const { admin, calls } = fakeAdmin([{ data: live, error: null }]);
    await findCodeBySlugForOwner(admin, "abcdefgh", OWNER);
    expect(calls[0]!.eqs).toEqual([
      ["slug", "abcdefgh"],
      ["user_id", OWNER],
    ]);
  });

  it("global lookups are not scoped to an owner, so guest links resolve", async () => {
    const { admin, calls } = fakeAdmin([{ data: guest, error: null }]);
    expect(await findCodeBySlug(admin, "abcdefgh")).toEqual(guest);
    expect(calls[0]!.eqs).toEqual([["slug", "abcdefgh"]]);
  });
});

describe("verified custom domain lookup", () => {
  it("returns only verified rows and retries once", async () => {
    const row = { id: "d1", user_id: OWNER, hostname: "qr.cafe.example" };
    const { admin, calls } = fakeAdmin([
      { data: null, error: { message: "timeout" } },
      { data: row, error: null },
    ]);
    expect(await findVerifiedCustomDomain(admin, "qr.cafe.example")).toEqual(row);
    expect(calls[1]!.eqs).toContainEqual(["status", "verified"]);
  });

  it("returns error instead of null when the lookup keeps failing", async () => {
    const { admin } = fakeAdmin([
      { data: null, error: { message: "db down" } },
      { data: null, error: { message: "db down" } },
    ]);
    expect(await findVerifiedCustomDomain(admin, "qr.cafe.example")).toBe("error");
  });

  it("returns null for an unknown or unverified host", async () => {
    const { admin } = fakeAdmin([{ data: null, error: null }]);
    expect(await findVerifiedCustomDomain(admin, "nope.example")).toBeNull();
  });
});
