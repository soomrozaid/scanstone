/**
 * x402 v2 wire format for an HTTP resource server, using only the parts this
 * route needs: the `exact` scheme (EIP-3009 USDC transfer) on Base.
 *
 *   402 response   PAYMENT-REQUIRED  base64(JSON PaymentRequired), same JSON in the body
 *   paid request   PAYMENT-SIGNATURE base64(JSON PaymentPayload)
 *   200 response   PAYMENT-RESPONSE  base64(JSON SettleResponse)
 *
 * Spec: https://github.com/x402-foundation/x402 and https://www.x402.org
 */
import type { X402Config } from "@/lib/x402/config";

export const X402_VERSION = 2;
export const HEADER_PAYMENT_REQUIRED = "PAYMENT-REQUIRED";
export const HEADER_PAYMENT_SIGNATURE = "PAYMENT-SIGNATURE";
export const HEADER_PAYMENT_RESPONSE = "PAYMENT-RESPONSE";

export type ResourceInfo = {
  url: string;
  description?: string;
  mimeType?: string;
};

export type PaymentRequirements = {
  scheme: string;
  network: string;
  asset: string;
  amount: string;
  payTo: string;
  maxTimeoutSeconds: number;
  extra: Record<string, unknown>;
};

export type PaymentRequired = {
  x402Version: number;
  error?: string;
  resource: ResourceInfo;
  accepts: PaymentRequirements[];
  extensions?: Record<string, unknown>;
};

export type PaymentPayload = {
  x402Version: number;
  resource?: ResourceInfo;
  accepted: PaymentRequirements;
  payload: Record<string, unknown>;
  extensions?: Record<string, unknown>;
};

export type SettleResponse = {
  success: boolean;
  errorReason?: string;
  errorMessage?: string;
  payer?: string;
  transaction: string;
  network: string;
  amount?: string;
};

export function encodeHeader(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64");
}

export function decodeHeader<T>(value: string): T | null {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length > 16_384)
    return null;
  try {
    return JSON.parse(Buffer.from(value, "base64").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function buildRequirements(config: X402Config): PaymentRequirements {
  return {
    scheme: "exact",
    network: config.network,
    asset: config.asset,
    amount: config.amount,
    payTo: config.payTo,
    maxTimeoutSeconds: config.maxTimeoutSeconds,
    extra: { name: config.assetName, version: config.assetVersion },
  };
}

export function buildPaymentRequired(
  config: X402Config,
  resource: ResourceInfo,
  opts: { error?: string; extensions?: Record<string, unknown> } = {},
): PaymentRequired {
  const body: PaymentRequired = {
    x402Version: X402_VERSION,
    resource,
    accepts: [buildRequirements(config)],
  };
  if (opts.error) body.error = opts.error;
  if (opts.extensions) body.extensions = opts.extensions;
  return body;
}

/** Does the payment the client signed ask for exactly what we quoted? */
export function matchesRequirements(
  payload: PaymentPayload,
  required: PaymentRequirements,
): boolean {
  const a = payload.accepted;
  if (!a || typeof a !== "object") return false;
  return (
    a.scheme === required.scheme &&
    a.network === required.network &&
    typeof a.asset === "string" &&
    a.asset.toLowerCase() === required.asset.toLowerCase() &&
    typeof a.payTo === "string" &&
    a.payTo.toLowerCase() === required.payTo.toLowerCase() &&
    a.amount === required.amount
  );
}

export function isPaymentPayload(value: unknown): value is PaymentPayload {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    v.x402Version === X402_VERSION &&
    !!v.accepted &&
    typeof v.accepted === "object" &&
    !!v.payload &&
    typeof v.payload === "object"
  );
}
