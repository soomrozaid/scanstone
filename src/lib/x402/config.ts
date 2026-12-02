/**
 * Settings for the paid x402 route (POST /api/x402/qr-code).
 *
 * Off by default. The route only answers once X402_PAY_TO_ADDRESS is set and a
 * facilitator is usable. Reads an env object so tests can pass their own.
 * Kept free of server-only imports so tests and docs can use it.
 */

export const USDC_DECIMALS = 6;
export const DEFAULT_PRICE_USD = "1.00";
export const DEFAULT_NETWORK = "eip155:8453";
export const DEFAULT_FACILITATOR_URL =
  "https://api.cdp.coinbase.com/platform/v2/x402";
export const MAX_TIMEOUT_SECONDS = 300;
/** A price above this is almost certainly a typo for a one-QR-code job. */
export const MAX_PRICE_USD = 100;

/** Networks this route can charge on. Circle-native USDC only. */
export const NETWORKS = {
  "eip155:8453": {
    label: "Base",
    asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    assetName: "USD Coin",
    assetVersion: "2",
  },
  // For testing with test USDC before going live. PayAPI Market only pays on Base mainnet.
  "eip155:84532": {
    label: "Base Sepolia (test)",
    asset: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    assetName: "USDC",
    assetVersion: "2",
  },
} as const;

export type X402Network = keyof typeof NETWORKS;

export type FacilitatorAuth =
  { type: "none" } | { type: "cdp"; keyId: string; keySecret: string };

export type X402Config = {
  enabled: true;
  payTo: string;
  network: X402Network;
  asset: string;
  assetName: string;
  assetVersion: string;
  /** Integer USDC base units (6 decimals), as a string. */
  amount: string;
  priceUsd: string;
  facilitatorUrl: string;
  facilitatorAuth: FacilitatorAuth;
  maxTimeoutSeconds: number;
};

export type X402Disabled = { enabled: false; reason: string };

type Env = Record<string, string | undefined>;

const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;

/** "1.25" -> "1250000". Exact decimal math, no floats. Returns null when invalid. */
export function usdToAtomic(price: string): string | null {
  const match = /^(\d{1,6})(?:\.(\d{1,6}))?$/.exec(price.trim());
  if (!match) return null;
  const whole = match[1]!;
  const frac = (match[2] ?? "").padEnd(USDC_DECIMALS, "0");
  const atomic = BigInt(whole) * BigInt(10 ** USDC_DECIMALS) + BigInt(frac);
  if (atomic <= BigInt(0)) return null;
  if (atomic > BigInt(MAX_PRICE_USD) * BigInt(10 ** USDC_DECIMALS)) return null;
  return atomic.toString();
}

export function formatUsd(atomic: string): string {
  const n = BigInt(atomic);
  const unit = BigInt(10 ** USDC_DECIMALS);
  const whole = n / unit;
  const frac = (n % unit)
    .toString()
    .padStart(USDC_DECIMALS, "0")
    .replace(/0+$/, "");
  return frac.length >= 2
    ? `${whole}.${frac}`
    : `${whole}.${frac.padEnd(2, "0")}`;
}

export function readX402Config(
  env: Env = process.env,
): X402Config | X402Disabled {
  const payTo = env.X402_PAY_TO_ADDRESS?.trim();
  if (!payTo)
    return { enabled: false, reason: "X402_PAY_TO_ADDRESS is not set" };
  if (!ADDRESS_PATTERN.test(payTo)) {
    return {
      enabled: false,
      reason: "X402_PAY_TO_ADDRESS is not a 0x EVM address",
    };
  }

  const networkRaw = env.X402_NETWORK?.trim() || DEFAULT_NETWORK;
  if (!(networkRaw in NETWORKS)) {
    return {
      enabled: false,
      reason: "X402_NETWORK must be eip155:8453 or eip155:84532",
    };
  }
  const network = networkRaw as X402Network;
  const net = NETWORKS[network];

  const priceUsd = env.X402_PRICE_USD?.trim() || DEFAULT_PRICE_USD;
  const amount = usdToAtomic(priceUsd);
  if (!amount) {
    return {
      enabled: false,
      reason: `X402_PRICE_USD must be a USD amount above 0 and up to ${MAX_PRICE_USD}`,
    };
  }

  const facilitatorUrl = (
    env.X402_FACILITATOR_URL?.trim() || DEFAULT_FACILITATOR_URL
  ).replace(/\/+$/, "");
  try {
    const u = new URL(facilitatorUrl);
    if (u.protocol !== "https:" && u.hostname !== "localhost")
      throw new Error("not https");
  } catch {
    return {
      enabled: false,
      reason: "X402_FACILITATOR_URL must be an https URL",
    };
  }

  const keyId = env.CDP_API_KEY_ID?.trim();
  const keySecret = env.CDP_API_KEY_SECRET?.trim();
  const usesCdp = new URL(facilitatorUrl).hostname === "api.cdp.coinbase.com";
  let facilitatorAuth: FacilitatorAuth = { type: "none" };
  if (keyId && keySecret) {
    facilitatorAuth = { type: "cdp", keyId, keySecret };
  } else if (usesCdp) {
    return {
      enabled: false,
      reason:
        "The Coinbase CDP facilitator needs CDP_API_KEY_ID and CDP_API_KEY_SECRET",
    };
  }

  return {
    enabled: true,
    payTo,
    network,
    asset: net.asset,
    assetName: net.assetName,
    assetVersion: net.assetVersion,
    amount,
    priceUsd: formatUsd(amount),
    facilitatorUrl,
    facilitatorAuth,
    maxTimeoutSeconds: MAX_TIMEOUT_SECONDS,
  };
}
