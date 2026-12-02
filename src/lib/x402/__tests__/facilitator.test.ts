import { describe, expect, it, vi } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import {
  createHttpFacilitator,
  FacilitatorUnavailableError,
} from "@/lib/x402/facilitator";
import type { PaymentPayload, PaymentRequirements } from "@/lib/x402/protocol";

const requirements: PaymentRequirements = {
  scheme: "exact",
  network: "eip155:8453",
  asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  amount: "1000000",
  payTo: "0x1111111111111111111111111111111111111111",
  maxTimeoutSeconds: 300,
  extra: { name: "USD Coin", version: "2" },
};
const payload: PaymentPayload = {
  x402Version: 2,
  accepted: requirements,
  payload: { signature: "0xabc" },
};

function reply(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe("createHttpFacilitator", () => {
  it("posts the v2 verify body to {url}/verify", async () => {
    const fetchImpl = reply(200, { isValid: true, payer: "0xpayer" });
    const f = createHttpFacilitator(
      "https://facilitator.example.com/x402",
      { type: "none" },
      fetchImpl as unknown as typeof fetch,
    );
    await expect(f.verify(payload, requirements)).resolves.toEqual({
      isValid: true,
      payer: "0xpayer",
    });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://facilitator.example.com/x402/verify");
    expect(init.method).toBe("POST");
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    expect(JSON.parse(init.body as string)).toEqual({
      x402Version: 2,
      paymentPayload: payload,
      paymentRequirements: requirements,
    });
  });

  it("sends a CDP bearer token bound to the exact method, host and path", async () => {
    const { privateKey } = generateKeyPairSync("ed25519");
    const jwk = privateKey.export({ format: "jwk" });
    const keySecret = Buffer.concat([
      Buffer.from(jwk.d!, "base64url"),
      Buffer.from(jwk.x!, "base64url"),
    ]).toString("base64");
    const fetchImpl = reply(200, {
      success: true,
      transaction: "0xtx",
      network: "eip155:8453",
      payer: "0xpayer",
    });
    const f = createHttpFacilitator(
      "https://api.cdp.coinbase.com/platform/v2/x402",
      { type: "cdp", keyId: "kid", keySecret },
      fetchImpl as unknown as typeof fetch,
    );
    await f.settle(payload, requirements);

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.cdp.coinbase.com/platform/v2/x402/settle");
    const auth = (init.headers as Record<string, string>).Authorization!;
    expect(auth).toMatch(/^Bearer /);
    const claims = JSON.parse(
      Buffer.from(auth.split(".")[1]!, "base64url").toString(),
    );
    expect(claims.uris).toEqual([
      "POST api.cdp.coinbase.com/platform/v2/x402/settle",
    ]);
  });

  it("returns a 400 verdict as a normal not-valid result", async () => {
    const f = createHttpFacilitator(
      "https://f.example.com",
      { type: "none" },
      reply(400, {
        isValid: false,
        invalidReason: "insufficient_funds",
      }) as unknown as typeof fetch,
    );
    await expect(f.verify(payload, requirements)).resolves.toMatchObject({
      isValid: false,
      invalidReason: "insufficient_funds",
    });
  });

  it("treats outages, bad bodies and network errors as unavailable", async () => {
    const down = createHttpFacilitator(
      "https://f.example.com",
      { type: "none" },
      reply(503, { error: "down" }) as unknown as typeof fetch,
    );
    await expect(down.verify(payload, requirements)).rejects.toBeInstanceOf(
      FacilitatorUnavailableError,
    );

    const odd = createHttpFacilitator(
      "https://f.example.com",
      { type: "none" },
      reply(200, { ok: true }) as unknown as typeof fetch,
    );
    await expect(odd.settle(payload, requirements)).rejects.toBeInstanceOf(
      FacilitatorUnavailableError,
    );

    const boom = createHttpFacilitator(
      "https://f.example.com",
      { type: "none" },
      vi.fn(async () => {
        throw new Error("ECONNRESET");
      }) as unknown as typeof fetch,
    );
    await expect(boom.verify(payload, requirements)).rejects.toBeInstanceOf(
      FacilitatorUnavailableError,
    );
  });
});
