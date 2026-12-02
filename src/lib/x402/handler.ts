import { z } from "zod";
import { envClient } from "@/config/env.client";
import { log } from "@/lib/log";
import { renderQRSvg } from "@/lib/qr/svg";
import { claimUrl, qrImageUrl } from "@/lib/mcp/links";
import { createCodeViaAgent, type CreateResult } from "@/lib/mcp/agent-codes";
import type { GuestAdmin } from "@/lib/guest-links";
import type { WebRiskVerdict } from "@/lib/web-risk";
import type { X402Config, X402Disabled } from "@/lib/x402/config";
import {
  bazaarExtension,
  ROUTE_DESCRIPTION,
  X402_ROUTE_PATH,
} from "@/lib/x402/discovery";
import {
  FacilitatorUnavailableError,
  type Facilitator,
} from "@/lib/x402/facilitator";
import {
  buildPaymentRequired,
  buildRequirements,
  decodeHeader,
  encodeHeader,
  HEADER_PAYMENT_REQUIRED,
  HEADER_PAYMENT_RESPONSE,
  HEADER_PAYMENT_SIGNATURE,
  isPaymentPayload,
  matchesRequirements,
  type SettleResponse,
} from "@/lib/x402/protocol";

/**
 * POST /api/x402/qr-code
 *
 * 1. No PAYMENT-SIGNATURE header: answer 402 with the price (no database, no cost).
 * 2. With one: check the body, ask the facilitator to VERIFY the signed
 *    payment, create the code (existing URL safety checks and abuse caps), and
 *    only then SETTLE. A request that fails before settlement is never charged.
 * 3. If settlement fails after the code was made, the code is disabled so an
 *    unpaid code never goes live.
 */
export type X402Deps = {
  config: () => X402Config | X402Disabled;
  facilitator: (config: X402Config) => Facilitator;
  admin: () => GuestAdmin;
  createCode: typeof createCodeViaAgent;
  webRisk: (url: string) => Promise<WebRiskVerdict>;
};

const HEX = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use #rrggbb");

const bodySchema = z.object({
  url: z.string().min(1).max(2048),
  name: z.string().max(80).optional(),
  foreground: HEX.optional(),
  background: HEX.optional(),
  shape: z.enum(["square", "rounded", "dot"]).optional(),
  include_svg_markup: z.boolean().optional(),
  claim_token: z.string().max(100).optional(),
  user_accepted_notice: z.boolean().optional(),
  notice_version: z.string().max(40).optional(),
});

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": `Content-Type, ${HEADER_PAYMENT_SIGNATURE}`,
  "Access-Control-Expose-Headers": `${HEADER_PAYMENT_REQUIRED}, ${HEADER_PAYMENT_RESPONSE}`,
};

function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      ...CORS,
      ...headers,
    },
  });
}

function resourceInfo() {
  return {
    url: `${envClient.APP_URL.replace(/\/+$/, "")}${X402_ROUTE_PATH}`,
    description: ROUTE_DESCRIPTION,
    mimeType: "application/json",
  };
}

function challenge(
  config: X402Config,
  error?: string,
  extra: Record<string, string> = {},
): Response {
  const body = buildPaymentRequired(config, resourceInfo(), {
    error,
    extensions: bazaarExtension(),
  });
  return json(402, body, {
    [HEADER_PAYMENT_REQUIRED]: encodeHeader(body),
    ...extra,
  });
}

function notConfigured(reason: string): Response {
  // The reason can name env vars, so keep it in the logs and out of the response.
  log("warn", "x402_not_configured", { reason });
  return json(503, {
    error: "x402_not_configured",
    message: "Paid QR code creation over x402 is not switched on here.",
  });
}

export function handleOptions(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

/** GET returns the same 402 so discovery tools can read the price. It never creates anything. */
export async function handleGet(deps: X402Deps): Promise<Response> {
  const config = deps.config();
  if (!config.enabled) return notConfigured(config.reason);
  return challenge(config, undefined, { Allow: "POST, GET, OPTIONS" });
}

const FAILURE_STATUS: Record<string, number> = {
  notice_required: 400,
  invalid: 400,
  unsafe: 422,
  limit: 429,
  busy: 503,
  error: 500,
};

async function voidUnsettledCode(
  admin: GuestAdmin,
  codeId: string,
  slug: string,
): Promise<void> {
  try {
    const { error } = await admin
      .from("qr_codes")
      .update({ disabled_at: new Date().toISOString() })
      .eq("id", codeId);
    if (error)
      log("error", "x402_void_failed", {
        slug,
        error: String(error.message ?? error),
      });
  } catch (error) {
    log("error", "x402_void_failed", { slug, error: String(error) });
  }
}

function successBody(
  result: Extract<CreateResult, { ok: true }>,
  settled: SettleResponse,
  includeSvg: boolean,
) {
  const { code } = result;
  const body: Record<string, unknown> = {
    short_url: code.shortUrl,
    slug: code.slug,
    destination: code.destination,
    name: code.name,
    qr_svg_url: qrImageUrl(code.slug, "svg", result.design),
    qr_png_url: qrImageUrl(code.slug, "png", result.design),
    saved_to_account: false,
    redirect_expires: false,
    scans_tracked: true,
    payment: {
      transaction: settled.transaction,
      network: settled.network,
      payer: settled.payer ?? null,
    },
  };
  if (includeSvg) body.svg_markup = renderQRSvg(code.shortUrl, result.design);
  if (result.claimToken) {
    body.claim_token = result.claimToken;
    body.claim_url = claimUrl(result.claimToken);
    body.next_step =
      "Open claim_url and sign in to a free Scanstone account to keep this code, see scan counts and change where it points later.";
  }
  return body;
}

export async function handlePost(
  request: Request,
  deps: X402Deps,
): Promise<Response> {
  const config = deps.config();
  if (!config.enabled) return notConfigured(config.reason);

  const header = request.headers.get(HEADER_PAYMENT_SIGNATURE);
  if (!header) return challenge(config);

  const payload = decodeHeader<unknown>(header);
  if (!isPaymentPayload(payload))
    return challenge(config, "invalid_payment_header");

  const requirements = buildRequirements(config);
  if (!matchesRequirements(payload, requirements)) {
    return challenge(config, "payment_does_not_match_requirements");
  }

  // Check the request before touching the facilitator, so a bad body costs nothing.
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json(400, {
      error: "invalid_request",
      message: "Send a JSON body with a url.",
      settled: false,
    });
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return json(400, {
      error: "invalid_request",
      message: parsed.error.issues[0]?.message ?? "Invalid request body.",
      settled: false,
    });
  }
  const args = parsed.data;

  const facilitator = deps.facilitator(config);

  try {
    const verdict = await facilitator.verify(payload, requirements);
    if (!verdict.isValid) {
      log("info", "x402_verify_rejected", {
        reason: verdict.invalidReason ?? "unknown",
      });
      return challenge(config, verdict.invalidReason ?? "payment_invalid");
    }

    const admin = deps.admin();
    const result = await deps.createCode(admin, {
      kind: "code",
      destination: args.url,
      name: args.name,
      design: { fg: args.foreground, bg: args.background, shape: args.shape },
      userId: null,
      claimToken: args.claim_token,
      noticeAccepted: args.user_accepted_notice,
      noticeVersion: args.notice_version,
      webRisk: deps.webRisk,
    });
    if (!result.ok) {
      return json(FAILURE_STATUS[result.reason] ?? 400, {
        error: result.reason,
        message: result.error,
        settled: false,
      });
    }

    let settled: SettleResponse;
    try {
      settled = await facilitator.settle(payload, requirements);
    } catch (error) {
      await voidUnsettledCode(admin, result.code.id, result.code.slug);
      log("error", "x402_settle_unavailable", {
        slug: result.code.slug,
        payer: verdict.payer,
        error: String(error),
      });
      return json(502, {
        error: "settlement_unavailable",
        message:
          "The payment could not be settled, so no code was kept. Try again.",
        settled: false,
      });
    }
    if (!settled.success) {
      await voidUnsettledCode(admin, result.code.id, result.code.slug);
      log("warn", "x402_settle_failed", {
        slug: result.code.slug,
        reason: settled.errorReason,
      });
      return challenge(config, settled.errorReason ?? "settlement_failed", {
        [HEADER_PAYMENT_RESPONSE]: encodeHeader(settled),
      });
    }

    log("info", "x402_code_created", {
      slug: result.code.slug,
      payer: settled.payer ?? verdict.payer,
      transaction: settled.transaction,
      network: settled.network,
      amount: config.amount,
    });
    return json(
      200,
      successBody(result, settled, args.include_svg_markup !== false),
      {
        [HEADER_PAYMENT_RESPONSE]: encodeHeader(settled),
      },
    );
  } catch (error) {
    if (error instanceof FacilitatorUnavailableError) {
      log("error", "x402_facilitator_unavailable", { error: error.message });
      return json(502, {
        error: "facilitator_unavailable",
        message:
          "The payment service could not be reached. Nothing was charged. Try again shortly.",
        settled: false,
      });
    }
    log("error", "x402_failed", { error: String(error) });
    return json(500, {
      error: "internal_error",
      message: "Something went wrong. Nothing was charged.",
      settled: false,
    });
  }
}
