import { METADATA_HEADERS, protectedResourceMetadata } from "@/lib/mcp/oauth-metadata";

export const dynamic = "force-dynamic";

/** RFC 9728 metadata for https://www.scanstone.ca/api/mcp/account. */
export function GET() {
  return new Response(JSON.stringify(protectedResourceMetadata("/api/mcp/account")), {
    headers: METADATA_HEADERS,
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: METADATA_HEADERS });
}
