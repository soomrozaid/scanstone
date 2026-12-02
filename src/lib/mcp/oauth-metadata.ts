import "server-only";

/** Supabase Auth is the OAuth 2.1 authorization server for the MCP connector. */
export function authServerIssuer(): string {
  const base = (process.env.SUPABASE_URL ?? "").replace(/\/+$/, "");
  return `${base}/auth/v1`;
}

export function appOrigin(): string {
  return (process.env.APP_URL ?? "https://www.scanstone.ca").replace(/\/+$/, "");
}

export function protectedResourceMetadata(resourcePath: string) {
  return {
    resource: `${appOrigin()}${resourcePath}`,
    authorization_servers: [authServerIssuer()],
    bearer_methods_supported: ["header"],
    resource_name: "Scanstone",
    resource_documentation: `${appOrigin()}/ai`,
  };
}

export const METADATA_HEADERS = {
  "content-type": "application/json",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "*",
  "cache-control": "public, max-age=3600",
};
