import { authServerIssuer, METADATA_HEADERS } from "@/lib/mcp/oauth-metadata";

export const revalidate = 3600;

/**
 * Some MCP clients look for authorization server metadata on the MCP origin.
 * Serve Supabase Auth's own metadata (RFC 8414) unchanged, so issuer and
 * endpoints still point at Supabase.
 */
export async function GET() {
  const issuer = new URL(authServerIssuer());
  const url = `${issuer.origin}/.well-known/oauth-authorization-server${issuer.pathname}`;
  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return new Response("Not available", { status: 502 });
    return new Response(await res.text(), { headers: METADATA_HEADERS });
  } catch {
    return new Response("Not available", { status: 502 });
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: METADATA_HEADERS });
}
