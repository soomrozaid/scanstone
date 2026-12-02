import "server-only";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

export const MCP_SCOPES: string[] = [];

function decodeClaims(token: string): Record<string, unknown> | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

/**
 * Verify a bearer token issued by Scanstone's Supabase Auth (the OAuth 2.1
 * server). The auth server confirms the token, so a forged or expired one
 * never reaches a tool.
 */
export async function verifyScanstoneToken(
  _req: Request,
  bearerToken?: string,
): Promise<AuthInfo | undefined> {
  if (!bearerToken) return undefined;
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.auth.getUser(bearerToken);
    if (error || !data.user) return undefined;
    const claims = decodeClaims(bearerToken) ?? {};
    const exp = typeof claims.exp === "number" ? claims.exp : undefined;
    return {
      token: bearerToken,
      clientId: typeof claims.client_id === "string" ? claims.client_id : "scanstone-session",
      scopes: typeof claims.scope === "string" ? claims.scope.split(" ").filter(Boolean) : [],
      expiresAt: exp,
      extra: { userId: data.user.id },
    };
  } catch (error) {
    log("warn", "mcp_token_verify_failed", { error: String(error) });
    return undefined;
  }
}

export function userIdFrom(authInfo: AuthInfo | undefined): string | null {
  const id = authInfo?.extra?.userId;
  return typeof id === "string" && id ? id : null;
}
