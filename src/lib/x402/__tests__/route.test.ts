import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCodeViaAgent } from "@/lib/mcp/agent-codes";
import { handlePost, type X402Deps } from "@/lib/x402/handler";
import { buildRequirements, encodeHeader } from "@/lib/x402/protocol";
import { readX402Config, type X402Config } from "@/lib/x402/config";

const X402_ENV = [
  "X402_PAY_TO_ADDRESS",
  "X402_PRICE_USD",
  "X402_NETWORK",
  "X402_FACILITATOR_URL",
  "CDP_API_KEY_ID",
  "CDP_API_KEY_SECRET",
];

beforeEach(() => {
  for (const name of X402_ENV) delete process.env[name];
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("the real route module", () => {
  it("is off by default: 503 on POST, GET and with a payment header", async () => {
    const { POST, GET } = await import("@/app/api/x402/qr-code/route");
    const res = await POST(
      new Request("https://www.scanstone.ca/api/x402/qr-code", {
        method: "POST",
        body: "{}",
      }),
    );
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("x402_not_configured");
    expect((await GET()).status).toBe(503);
  });

  it("answers 402 once a wallet and a keyless facilitator are configured", async () => {
    process.env.X402_PAY_TO_ADDRESS =
      "0x1111111111111111111111111111111111111111";
    process.env.X402_FACILITATOR_URL = "https://facilitator.example.com";
    const { POST } = await import("@/app/api/x402/qr-code/route");
    const res = await POST(
      new Request("https://www.scanstone.ca/api/x402/qr-code", {
        method: "POST",
        body: "{}",
      }),
    );
    expect(res.status).toBe(402);
    expect(res.headers.get("PAYMENT-REQUIRED")).toBeTruthy();
  });
});

describe("with Scanstone's real creation helper", () => {
  const read = readX402Config({
    X402_PAY_TO_ADDRESS: "0x1111111111111111111111111111111111111111",
    X402_FACILITATOR_URL: "https://facilitator.example.com",
  });
  if (!read.enabled) throw new Error(read.reason);
  const config: X402Config = read;

  function run(body: unknown) {
    const settle = vi.fn();
    const deps: X402Deps = {
      config: () => config,
      facilitator: () => ({
        verify: async () => ({ isValid: true, payer: "0xp" }),
        settle,
      }),
      // Notice and URL checks run before any database call, so no client is needed.
      admin: () =>
        ({ rpc: vi.fn(), from: vi.fn() }) as unknown as ReturnType<
          X402Deps["admin"]
        >,
      createCode: createCodeViaAgent,
      webRisk: async () => ({ status: "skipped" }),
    };
    const req = new Request("https://www.scanstone.ca/api/x402/qr-code", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "PAYMENT-SIGNATURE": encodeHeader({
          x402Version: 2,
          accepted: buildRequirements(config),
          payload: { signature: "0xsig" },
        }),
      },
      body: JSON.stringify(body),
    });
    return { res: handlePost(req, deps), settle };
  }

  it("will not take payment for a no-account code until the notice is accepted", async () => {
    const { res, settle } = run({ url: "https://example.com/menu" });
    const out = await res;
    expect(out.status).toBe(400);
    expect(await out.json()).toMatchObject({
      error: "notice_required",
      settled: false,
    });
    expect(settle).not.toHaveBeenCalled();
  });

  it("will not take payment for a local-network destination", async () => {
    const { res, settle } = run({
      url: "http://192.168.1.5/admin",
      user_accepted_notice: true,
      notice_version: "v1-agent",
    });
    const out = await res;
    expect(out.status).toBe(400);
    expect(await out.json()).toMatchObject({
      error: "invalid",
      settled: false,
    });
    expect(settle).not.toHaveBeenCalled();
  });
});
