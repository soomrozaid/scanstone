/**
 * Public key proving Scanstone controls this domain, for publishing to the
 * official MCP Registry. The same key is in the scanstone.ca DNS TXT record
 * (DNS auth, namespace ca.scanstone). The private key is never in the repo.
 */
export const dynamic = "force-static";

const PROOF = "v=MCPv1; k=ed25519; p=PzUy+3gATVVQaMDoaiYFcc3olIPIE41voNosmRP3sfI=";

export function GET() {
  return new Response(PROOF, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
