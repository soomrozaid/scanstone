import { buildMcpRoute } from "@/lib/mcp/handler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Scanstone MCP server: works without an account, and with a Scanstone OAuth token. */
const handler = buildMcpRoute(false);

export { handler as GET, handler as POST, handler as DELETE };
