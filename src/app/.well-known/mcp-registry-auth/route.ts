/**
 * Public key proving Scanstone controls this domain, for publishing to the
 * official MCP Registry (HTTP domain auth). The private key is never in the repo.
 */
export const dynamic = "force-static";

const PROOF = "v=MCPv1; k=ed25519; p=Z12KDoXw3Z+fpeRCYgvluPpHqNMWtTGjnivWh6d5VKI=";

export function GET() {
  return new Response(PROOF, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
