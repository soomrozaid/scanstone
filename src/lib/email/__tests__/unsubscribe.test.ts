import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/config/env.server", () => ({ envServer: { SUPABASE_SECRET_KEY: "k" } }));

import { unsubscribeToken, unsubscribeUrl, verifyUnsubscribeToken } from "../unsubscribe";

describe("unsubscribe tokens", () => {
  const id = "11111111-1111-4111-8111-111111111111";

  it("verifies only for the user and secret they were made for", () => {
    const t = unsubscribeToken(id, "secret");
    expect(verifyUnsubscribeToken(id, t, "secret")).toBe(true);
    expect(verifyUnsubscribeToken("22222222-2222-4222-8222-222222222222", t, "secret")).toBe(false);
    expect(verifyUnsubscribeToken(id, t, "other")).toBe(false);
    expect(verifyUnsubscribeToken(id, "", "secret")).toBe(false);
    expect(verifyUnsubscribeToken(id, t + "0", "secret")).toBe(false);
  });

  it("builds a link on the app origin", () => {
    const url = unsubscribeUrl("https://www.scanstone.ca", id);
    expect(url).toMatch(/^https:\/\/www\.scanstone\.ca\/api\/email\/unsubscribe\?u=.+&t=[0-9a-f]{40}$/);
  });
});
