import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkWebRisk } from "@/lib/web-risk";
import { createCodeViaAgent } from "@/lib/mcp/agent-codes";
import { readX402Config } from "@/lib/x402/config";
import { createHttpFacilitator } from "@/lib/x402/facilitator";
import {
  handleGet,
  handleOptions,
  handlePost,
  type X402Deps,
} from "@/lib/x402/handler";

/**
 * Paid QR code creation over x402 (USDC on Base). Off unless
 * X402_PAY_TO_ADDRESS is set. See docs/OPERATIONS.md, "x402 paid route".
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deps: X402Deps = {
  config: () => readX402Config(),
  facilitator: (config) =>
    createHttpFacilitator(config.facilitatorUrl, config.facilitatorAuth),
  admin: () => createSupabaseAdminClient(),
  createCode: createCodeViaAgent,
  webRisk: (url) => checkWebRisk(url),
};

export function POST(request: Request) {
  return handlePost(request, deps);
}

export function GET() {
  return handleGet(deps);
}

export function OPTIONS() {
  return handleOptions();
}
