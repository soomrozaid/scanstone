import "server-only";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { verifyScanstoneToken } from "@/lib/mcp/auth";
import { registerScanstoneTools, SERVER_INSTRUCTIONS } from "@/lib/mcp/server";
import { MCP_SERVER_NAME, MCP_SERVER_VERSION } from "@/lib/mcp/constants";

export const PROTECTED_RESOURCE_PATH = "/.well-known/oauth-protected-resource";

export function buildMcpRoute(accountOnly: boolean) {
  const handler = createMcpHandler(
    (server) => registerScanstoneTools(server, { accountOnly }),
    {
      serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
      instructions: SERVER_INSTRUCTIONS,
      telemetry: false,
    },
  );
  return withMcpAuth(handler, verifyScanstoneToken, {
    required: accountOnly,
    resourceMetadataPath: accountOnly
      ? `${PROTECTED_RESOURCE_PATH}/api/mcp/account`
      : PROTECTED_RESOURCE_PATH,
  });
}
