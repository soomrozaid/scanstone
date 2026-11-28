/**
 * Settings for the Scanstone MCP server (AI assistant connector).
 * Kept free of server-only imports so tests and docs pages can read them.
 */

/** Stored on guest rows created through an assistant, next to the time of the user's yes. */
export const AGENT_NOTICE_VERSION = "v1-agent";

/** The assistant shows this to the user and only continues after a clear yes. */
export const AGENT_NOTICE_TEXT =
  "Without a free Scanstone account, this link may not be kept forever. Do you want to continue without one?";

export const MCP_SERVER_NAME = "scanstone";
export const MCP_SERVER_VERSION = "1.0.0";

/** Abuse caps for anonymous (no account) creation through the connector. */
export const MCP_LIMITS = {
  /** All anonymous connector creations, per rolling day. */
  anonGlobalDaily: 300,
  /** Anonymous creations pointing at one destination host, per rolling day. */
  anonPerDomainDaily: 20,
  /** Anonymous creations under one claim token, per rolling day. */
  anonPerClaimTokenDaily: 10,
  /** Unclaimed codes allowed under one claim token. */
  unclaimedPerClaimToken: 25,
  /** Unclaimed connector-made codes allowed in total before we pause anonymous creation. */
  unclaimedGlobal: 5000,
  /** Tool calls per claim token or account, per rolling hour. */
  toolCallsPerHour: 120,
} as const;

export const DAY_SECONDS = 60 * 60 * 24;
export const HOUR_SECONDS = 60 * 60;

/** Claim tokens are 32 random bytes, base64url. */
export const CLAIM_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
