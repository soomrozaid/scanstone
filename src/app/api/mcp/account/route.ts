import { buildMcpRoute } from "@/lib/mcp/handler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Same tools, but sign-in is required, so MCP clients start OAuth right away. */
const handler = buildMcpRoute(true);

export { handler as GET, handler as POST, handler as DELETE };
