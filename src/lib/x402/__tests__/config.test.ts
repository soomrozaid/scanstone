import { describe, expect, it } from "vitest";
import { formatUsd, readX402Config, usdToAtomic } from "@/lib/x402/config";

const WALLET = "0x1111111111111111111111111111111111111111";
const CDP = { CDP_API_KEY_ID: "key-id", CDP_API_KEY_SECRET: "secret" };

describe("readX402Config", () => {
  it("is off when no wallet is set", () => {
    expect(readX402Config({})).toEqual({
      enabled: false,
      reason: "X402_PAY_TO_ADDRESS is not set",
    });
    expect(readX402Config({ X402_PAY_TO_ADDRESS: "  " }).enabled).toBe(false);
  });

  it("is off for a wallet that is not an EVM address", () => {
    expect(
      readX402Config({ X402_PAY_TO_ADDRESS: "0x123", ...CDP }).enabled,
    ).toBe(false);
    expect(
      readX402Config({ X402_PAY_TO_ADDRESS: "bc1qxyz", ...CDP }).enabled,
    ).toBe(false);
  });

  it("is off with the default CDP facilitator until its keys are set", () => {
    const cfg = readX402Config({ X402_PAY_TO_ADDRESS: WALLET });
    expect(cfg.enabled).toBe(false);
    expect(cfg.enabled === false && cfg.reason).toMatch(/CDP_API_KEY_ID/);
  });

  it("turns on with a wallet and CDP keys, defaulting to $1.00 USDC on Base", () => {
    const cfg = readX402Config({ X402_PAY_TO_ADDRESS: WALLET, ...CDP });
    expect(cfg).toMatchObject({
      enabled: true,
      payTo: WALLET,
      network: "eip155:8453",
      asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      assetName: "USD Coin",
      assetVersion: "2",
      amount: "1000000",
      priceUsd: "1.00",
      facilitatorUrl: "https://api.cdp.coinbase.com/platform/v2/x402",
      facilitatorAuth: { type: "cdp", keyId: "key-id", keySecret: "secret" },
    });
  });

  it("reads a custom price", () => {
    const cfg = readX402Config({
      X402_PAY_TO_ADDRESS: WALLET,
      X402_PRICE_USD: "0.05",
      ...CDP,
    });
    expect(cfg).toMatchObject({
      enabled: true,
      amount: "50000",
      priceUsd: "0.05",
    });
  });

  it("rejects a price that is zero, negative, junk or far too high", () => {
    for (const price of [
      "0",
      "0.00",
      "-1",
      "abc",
      "1e3",
      "1.0000001",
      "101",
      "1,00",
    ]) {
      expect(
        readX402Config({
          X402_PAY_TO_ADDRESS: WALLET,
          X402_PRICE_USD: price,
          ...CDP,
        }).enabled,
        price,
      ).toBe(false);
    }
  });

  it("allows a keyless facilitator at a custom https URL", () => {
    const cfg = readX402Config({
      X402_PAY_TO_ADDRESS: WALLET,
      X402_FACILITATOR_URL: "https://facilitator.example.com/",
    });
    expect(cfg).toMatchObject({
      enabled: true,
      facilitatorUrl: "https://facilitator.example.com",
      facilitatorAuth: { type: "none" },
    });
  });

  it("refuses a non-https facilitator and unknown networks", () => {
    expect(
      readX402Config({
        X402_PAY_TO_ADDRESS: WALLET,
        X402_FACILITATOR_URL: "http://facilitator.example.com",
      }).enabled,
    ).toBe(false);
    expect(
      readX402Config({
        X402_PAY_TO_ADDRESS: WALLET,
        X402_NETWORK: "eip155:1",
        ...CDP,
      }).enabled,
    ).toBe(false);
  });

  it("supports Base Sepolia for test payments", () => {
    const cfg = readX402Config({
      X402_PAY_TO_ADDRESS: WALLET,
      X402_NETWORK: "eip155:84532",
      ...CDP,
    });
    expect(cfg).toMatchObject({
      enabled: true,
      network: "eip155:84532",
      asset: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    });
  });
});

describe("price helpers", () => {
  it("converts dollars to USDC base units without float error", () => {
    expect(usdToAtomic("1")).toBe("1000000");
    expect(usdToAtomic("0.10")).toBe("100000");
    expect(usdToAtomic("2.345678")).toBe("2345678");
    expect(usdToAtomic("0.000001")).toBe("1");
  });

  it("formats base units back as dollars", () => {
    expect(formatUsd("1000000")).toBe("1.00");
    expect(formatUsd("20000")).toBe("0.02");
    expect(formatUsd("1250000")).toBe("1.25");
    expect(formatUsd("1500")).toBe("0.0015");
  });
});
