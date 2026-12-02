import type { FacilitatorAuth } from "@/lib/x402/config";
import { buildCdpJwt } from "@/lib/x402/cdp-jwt";
import type {
  PaymentPayload,
  PaymentRequirements,
  SettleResponse,
} from "@/lib/x402/protocol";
import { X402_VERSION } from "@/lib/x402/protocol";

/**
 * Direct client for an x402 facilitator's /verify and /settle endpoints.
 * Works with the Coinbase CDP facilitator (JWT auth) and with keyless
 * facilitators. The facilitator checks the signed authorization and submits
 * the USDC transfer; this server never holds keys or funds.
 */
export type VerifyResult = {
  isValid: boolean;
  invalidReason?: string;
  invalidMessage?: string;
  payer?: string;
};

export interface Facilitator {
  verify(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
  ): Promise<VerifyResult>;
  settle(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
  ): Promise<SettleResponse>;
}

/** The facilitator was unreachable or answered with something we can't read. */
export class FacilitatorUnavailableError extends Error {}

const TIMEOUT_MS = { verify: 8_000, settle: 30_000 } as const;

export function createHttpFacilitator(
  baseUrl: string,
  auth: FacilitatorAuth,
  fetchImpl: typeof fetch = fetch,
): Facilitator {
  const base = new URL(baseUrl);

  async function call<T>(
    op: "verify" | "settle",
    body: unknown,
  ): Promise<{ status: number; data: T }> {
    const path = `${base.pathname.replace(/\/+$/, "")}/${op}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (auth.type === "cdp") {
      const jwt = buildCdpJwt({
        keyId: auth.keyId,
        keySecret: auth.keySecret,
        method: "POST",
        host: base.host,
        path,
      });
      headers.Authorization = `Bearer ${jwt}`;
    }
    let res: Response;
    try {
      res = await fetchImpl(`${base.origin}${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS[op]),
      });
    } catch (error) {
      throw new FacilitatorUnavailableError(
        `facilitator ${op} request failed: ${String(error)}`,
      );
    }
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      throw new FacilitatorUnavailableError(
        `facilitator ${op} returned status ${res.status} with no JSON`,
      );
    }
    // The facilitator uses 400 with a JSON verdict for a bad payment; anything
    // else that is not 200 is an outage or a config problem on our side.
    if (!res.ok && res.status !== 400 && res.status !== 402) {
      throw new FacilitatorUnavailableError(
        `facilitator ${op} returned status ${res.status}`,
      );
    }
    return { status: res.status, data: data as T };
  }

  const request = (
    payload: PaymentPayload,
    requirements: PaymentRequirements,
  ) => ({
    x402Version: X402_VERSION,
    paymentPayload: payload,
    paymentRequirements: requirements,
  });

  return {
    async verify(payload, requirements) {
      const { data } = await call<VerifyResult>(
        "verify",
        request(payload, requirements),
      );
      if (typeof data?.isValid !== "boolean") {
        throw new FacilitatorUnavailableError(
          "facilitator verify returned an unexpected body",
        );
      }
      return data;
    },
    async settle(payload, requirements) {
      const { data } = await call<SettleResponse>(
        "settle",
        request(payload, requirements),
      );
      if (typeof data?.success !== "boolean") {
        throw new FacilitatorUnavailableError(
          "facilitator settle returned an unexpected body",
        );
      }
      return {
        ...data,
        transaction: data.transaction ?? "",
        network: data.network ?? requirements.network,
      };
    },
  };
}
