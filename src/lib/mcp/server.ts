import "server-only";
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { renderQRPng } from "@/lib/qr/png";
import { renderQRSvg } from "@/lib/qr/svg";
import { checkWebRisk } from "@/lib/web-risk";
import { log } from "@/lib/log";
import { queuePlanLimitCheck } from "@/lib/email";
import { envClient } from "@/config/env.client";
import { hashGuestToken } from "@/lib/guest-cookie";
import { userIdFrom } from "@/lib/mcp/auth";
import {
  accountScanReports,
  allowToolCall,
  createCodeViaAgent,
  guestScanReports,
  isValidClaimToken,
  listAccountCodes,
  updateAccountDestination,
  type CreateResult,
  type ScanReport,
} from "@/lib/mcp/agent-codes";
import { AGENT_NOTICE_TEXT, AGENT_NOTICE_VERSION } from "@/lib/mcp/constants";
import { claimUrl, dashboardUrl, qrImageUrl, signupUrl } from "@/lib/mcp/links";

type ToolResult = {
  content: Array<
    { type: "text"; text: string } | { type: "image"; data: string; mimeType: string }
  >;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
  _meta?: Record<string, unknown>;
};

type Ctx = { http?: { authInfo?: AuthInfo } };

function appBase() {
  return envClient.APP_URL.replace(/\/+$/, "");
}

export const SERVER_INSTRUCTIONS = [
  "Scanstone makes QR codes and short links (scst.one) whose redirects never expire, and counts scans.",
  "Use create_qr when the user wants a QR code for a web address, and create_short_link when they want a short link.",
  "If the user has not connected a Scanstone account, you must first show them this notice in your own words or verbatim and get a clear yes:",
  `"${AGENT_NOTICE_TEXT}"`,
  `Then call the tool with user_accepted_notice=true and notice_version="${AGENT_NOTICE_VERSION}". Never set it to true without asking.`,
  "Every result without an account includes a claim_url. Always give it to the user and suggest they open it to save the codes to a free Scanstone account, so the codes are kept, scan stats stay visible and destinations can be changed later.",
  "Reuse the claim_token from an earlier result in the same conversation so all codes share one claim link.",
  "Scan counts for codes made without an account can be read with get_scans and the claim_token.",
].join(" ");

const NOTICE_FIELDS = {
  user_accepted_notice: z
    .boolean()
    .optional()
    .describe(
      `Only for use without a connected account. Set true only after showing the user this notice and getting a clear yes: "${AGENT_NOTICE_TEXT}"`,
    ),
  notice_version: z
    .string()
    .optional()
    .describe(`The notice version the user accepted. Must be "${AGENT_NOTICE_VERSION}".`),
  claim_token: z
    .string()
    .optional()
    .describe(
      "Optional. A claim_token from an earlier Scanstone result in this conversation, so all codes share one claim link.",
    ),
};

const HEX = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use #rrggbb");

function text(t: string, extra: Partial<ToolResult> = {}): ToolResult {
  return { content: [{ type: "text", text: t }], ...extra };
}

function errorResult(message: string, extra: Partial<ToolResult> = {}): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true, ...extra };
}

function authChallengeMeta() {
  return {
    "mcp/www_authenticate": [
      `Bearer resource_metadata="${appBase()}/.well-known/oauth-protected-resource", error="invalid_token", error_description="Connect a Scanstone account to use this tool"`,
    ],
  };
}

function needAccount(what: string): ToolResult {
  return errorResult(
    `${what} needs a connected Scanstone account. Ask the user to connect their free Scanstone account to this assistant (sign in when prompted), or to use the account endpoint ${appBase()}/api/mcp/account. They can create a free account at ${signupUrl()}.`,
    { _meta: authChallengeMeta() },
  );
}

function claimNudge(url: string) {
  return `Give the user this link and suggest they open it to save the code to a free Scanstone account, so it is kept, scans stay visible and the destination can be changed later: ${url}`;
}

async function guardRate(admin: ReturnType<typeof createSupabaseAdminClient>, principal: string) {
  // First calls without a claim token are covered by the daily anonymous caps instead.
  if (principal === "anon") return null;
  if (await allowToolCall(admin, principal)) return null;
  return errorResult("Too many Scanstone requests in the last hour. Try again later.");
}

/** Never leak internal errors to the assistant; log them instead. */
function guarded<A>(tool: string, fn: (args: A, ctx: Ctx) => Promise<ToolResult>) {
  return async (args: A, ctx: Ctx): Promise<ToolResult> => {
    try {
      return await fn(args, ctx);
    } catch (error) {
      log("error", "mcp_tool_failed", { tool, error: String(error) });
      return errorResult("Scanstone had a problem with that request. Try again in a moment.");
    }
  };
}

function principalFor(userId: string | null, claimToken?: string): string {
  if (userId) return `user:${userId}`;
  if (isValidClaimToken(claimToken)) return `token:${hashGuestToken(claimToken)}`;
  return "anon";
}

function createdPayload(result: Extract<CreateResult, { ok: true }>, kind: "code" | "link") {
  const { code } = result;
  const payload: Record<string, unknown> = {
    slug: code.slug,
    short_url: code.shortUrl,
    destination: code.destination,
    name: code.name,
    saved_to_account: result.owner === "account",
    redirect_expires: false,
    scans_tracked: true,
  };
  if (kind === "code") {
    payload.qr_png_url = qrImageUrl(code.slug, "png", result.design);
    payload.qr_svg_url = qrImageUrl(code.slug, "svg", result.design);
  }
  if (result.owner === "account") {
    payload.manage_url = dashboardUrl(code.id);
  } else if (result.claimToken) {
    payload.claim_token = result.claimToken;
    payload.claim_url = claimUrl(result.claimToken);
    payload.next_step = claimNudge(claimUrl(result.claimToken));
  }
  return payload;
}

function reportText(reports: ScanReport[]): string {
  if (!reports.length) return "No codes found.";
  return reports
    .map((r) => {
      const countries = r.topCountries.map((c) => `${c.label} ${c.scans}`).join(", ") || "none yet";
      return `${r.name} (${r.shortUrl} -> ${r.destination}): ${r.scanCount} scans in total, ${r.scansInWindow} in the last ${r.windowDays} days. Last scan: ${r.lastScanAt ?? "none yet"}. Top countries: ${countries}.`;
    })
    .join("\n");
}

function reportJson(reports: ScanReport[]) {
  return reports.map((r) => ({
    slug: r.slug,
    name: r.name,
    short_url: r.shortUrl,
    destination: r.destination,
    total_scans: r.scanCount,
    window_days: r.windowDays,
    scans_in_window: r.scansInWindow,
    last_scan_at: r.lastScanAt,
    scans_by_day: r.byDay,
    top_countries: r.topCountries,
    devices: r.devices,
  }));
}

export function registerScanstoneTools(server: McpServer, opts: { accountOnly?: boolean } = {}) {
  const webRisk = (url: string) => checkWebRisk(url);
  const mixedAuth = opts.accountOnly
    ? [{ type: "oauth2", scopes: [] }]
    : [{ type: "noauth" }, { type: "oauth2", scopes: [] }];

  server.registerTool(
    "create_qr",
    {
      title: "Create a QR code",
      description:
        "Create a QR code for a web address. The code points to a short scst.one link whose redirect never expires and that counts scans, so the destination can be changed later without reprinting. Returns the QR image (PNG), PNG and SVG download links, and the short link. Without a connected account, first show the user the no-account notice and get a yes. Results made without an account include a claim link: always share it and encourage the user to save the code to a free Scanstone account.",
      inputSchema: z.object({
        url: z.string().min(1).max(2048).describe("The web address the QR code should open, e.g. https://example.com/menu"),
        name: z.string().max(80).optional().describe("Optional label, e.g. 'Front window menu'. Defaults to the site name."),
        foreground: HEX.optional().describe("Optional dark color as #rrggbb. Default #1c1917."),
        background: HEX.optional().describe("Optional light color as #rrggbb. Default #ffffff. Keep strong contrast."),
        shape: z.enum(["square", "rounded", "dot"]).optional().describe("Optional module shape. Default square."),
        include_svg_markup: z.boolean().optional().describe("Also return the raw SVG markup. Default false."),
        ...NOTICE_FIELDS,
      }),
      annotations: {
        title: "Create a QR code",
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
      _meta: { securitySchemes: mixedAuth },
    },
    guarded("create_qr", async (args, ctx: Ctx) => {
      const userId = userIdFrom(ctx.http?.authInfo);
      if (opts.accountOnly && !userId) return needAccount("Creating a code here");
      const admin = createSupabaseAdminClient();
      const limited = await guardRate(admin, principalFor(userId, args.claim_token));
      if (limited) return limited;
      const result = await createCodeViaAgent(admin, {
        kind: "code",
        destination: args.url,
        name: args.name,
        design: { fg: args.foreground, bg: args.background, shape: args.shape },
        userId,
        claimToken: args.claim_token,
        noticeAccepted: args.user_accepted_notice,
        noticeVersion: args.notice_version,
        webRisk,
      });
      if (!result.ok) return errorResult(result.error);
      log("info", "mcp_code_created", { kind: "code", owner: result.owner, client: ctx.http?.authInfo?.clientId ?? "anon" });
      if (result.owner === "account" && userId) queuePlanLimitCheck(userId);
      const payload = createdPayload(result, "code");
      const png = renderQRPng(result.code.shortUrl, {
        fg: result.design.fg,
        bg: result.design.bg,
        scale: 8,
      });
      if (args.include_svg_markup) {
        payload.svg_markup = renderQRSvg(result.code.shortUrl, result.design);
      }
      const lines = [
        `QR code ready. It opens ${result.code.shortUrl}, which redirects to ${result.code.destination}. The redirect never expires and scans are counted.`,
        `PNG: ${payload.qr_png_url}`,
        `SVG: ${payload.qr_svg_url}`,
      ];
      if (result.owner === "account") lines.push(`Saved to the user's Scanstone account: ${payload.manage_url}`);
      else lines.push(String(payload.next_step), `claim_token (reuse for more codes in this chat): ${payload.claim_token}`);
      return {
        content: [
          { type: "text", text: lines.join("\n") },
          { type: "image", data: png.toString("base64"), mimeType: "image/png" },
        ],
        structuredContent: payload,
      };
    }),
  );

  server.registerTool(
    "create_short_link",
    {
      title: "Create a short link",
      description:
        "Shorten a web address into a scst.one link whose redirect never expires and that counts clicks. Without a connected account, first show the user the no-account notice and get a yes. Results made without an account include a claim link: always share it and encourage the user to save the link to a free Scanstone account.",
      inputSchema: z.object({
        url: z.string().min(1).max(2048).describe("The web address to shorten."),
        name: z.string().max(80).optional().describe("Optional label. Defaults to the site name."),
        ...NOTICE_FIELDS,
      }),
      annotations: {
        title: "Create a short link",
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
      _meta: { securitySchemes: mixedAuth },
    },
    guarded("create_short_link", async (args, ctx: Ctx) => {
      const userId = userIdFrom(ctx.http?.authInfo);
      if (opts.accountOnly && !userId) return needAccount("Creating a link here");
      const admin = createSupabaseAdminClient();
      const limited = await guardRate(admin, principalFor(userId, args.claim_token));
      if (limited) return limited;
      const result = await createCodeViaAgent(admin, {
        kind: "link",
        destination: args.url,
        name: args.name,
        userId,
        claimToken: args.claim_token,
        noticeAccepted: args.user_accepted_notice,
        noticeVersion: args.notice_version,
        webRisk,
      });
      if (!result.ok) return errorResult(result.error);
      log("info", "mcp_code_created", { kind: "link", owner: result.owner, client: ctx.http?.authInfo?.clientId ?? "anon" });
      if (result.owner === "account" && userId) queuePlanLimitCheck(userId);
      const payload = createdPayload(result, "link");
      const lines = [
        `Short link ready: ${result.code.shortUrl} redirects to ${result.code.destination}. The redirect never expires and clicks are counted.`,
      ];
      if (result.owner === "account") lines.push(`Saved to the user's Scanstone account: ${payload.manage_url}`);
      else lines.push(String(payload.next_step), `claim_token (reuse for more links in this chat): ${payload.claim_token}`);
      return text(lines.join("\n"), { structuredContent: payload });
    }),
  );

  server.registerTool(
    "get_scans",
    {
      title: "Get scan stats",
      description:
        "Read scan or click counts for Scanstone codes: totals, recent days, top countries and devices. With a connected account, pass a slug or leave it empty for the most recent codes. Without an account, pass the claim_token from the create result.",
      inputSchema: z.object({
        slug: z.string().max(16).optional().describe("Optional slug (the part after scst.one/)."),
        claim_token: z.string().optional().describe("The claim_token from a create result, for codes made without an account."),
      }),
      annotations: {
        title: "Get scan stats",
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: { securitySchemes: mixedAuth },
    },
    guarded("get_scans", async (args, ctx: Ctx) => {
      const userId = userIdFrom(ctx.http?.authInfo);
      const slug = args.slug?.trim().toLowerCase() || undefined;
      const admin = createSupabaseAdminClient();
      if (userId) {
        const limited = await guardRate(admin, principalFor(userId));
        if (limited) return limited;
        const reports = await accountScanReports(admin, userId, slug);
        if (!reports.length) return errorResult(slug ? "No code with that slug in this account." : "This account has no codes yet.");
        return text(reportText(reports), { structuredContent: { codes: reportJson(reports) } });
      }
      if (!isValidClaimToken(args.claim_token)) {
        if (opts.accountOnly) return needAccount("Reading scans");
        return errorResult(
          "Pass the claim_token from the create result, or ask the user to connect their Scanstone account to read scans for saved codes.",
        );
      }
      const limited = await guardRate(admin, principalFor(null, args.claim_token));
      if (limited) return limited;
      const reports = await guestScanReports(admin, args.claim_token, slug);
      if (!reports.length) {
        return errorResult(
          "No unsaved codes match this claim token. If the user already saved them to an account, scans are in their Scanstone dashboard, or they can connect the account here.",
        );
      }
      const nudge = claimNudge(claimUrl(args.claim_token));
      return text(`${reportText(reports)}\n${nudge}`, {
        structuredContent: { codes: reportJson(reports), claim_url: claimUrl(args.claim_token) },
      });
    }),
  );

  server.registerTool(
    "list_my_codes",
    {
      title: "List my codes",
      description:
        "List the QR codes and short links saved in the user's connected Scanstone account, newest first, with destinations and total scans. Needs a connected account.",
      inputSchema: z.object({
        search: z.string().max(80).optional().describe("Optional text to match in the name or destination."),
        limit: z.number().int().min(1).max(100).optional().describe("How many to return. Default 25."),
      }),
      annotations: {
        title: "List my codes",
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: { securitySchemes: [{ type: "oauth2", scopes: [] }] },
    },
    guarded("list_my_codes", async (args, ctx: Ctx) => {
      const userId = userIdFrom(ctx.http?.authInfo);
      if (!userId) return needAccount("Listing codes");
      const admin = createSupabaseAdminClient();
      const limited = await guardRate(admin, principalFor(userId));
      if (limited) return limited;
      const { codes, total, maxCodes } = await listAccountCodes(admin, userId, args);
      const lines = codes.map((c) => `${c.name}: ${c.shortUrl} -> ${c.destination} (${c.scanCount} scans)`);
      return text(
        `${total} of ${maxCodes} codes used.${lines.length ? "\n" + lines.join("\n") : ""}`,
        {
          structuredContent: {
            total,
            max_codes: maxCodes,
            codes: codes.map((c) => ({
              slug: c.slug,
              name: c.name,
              short_url: c.shortUrl,
              destination: c.destination,
              total_scans: c.scanCount,
              created_at: c.createdAt,
              manage_url: dashboardUrl(c.id),
            })),
          },
        },
      );
    }),
  );

  server.registerTool(
    "update_destination",
    {
      title: "Change where a code points",
      description:
        "Change the destination of a saved QR code or short link in the user's connected Scanstone account. The printed code and short link stay the same; scans start going to the new address immediately. Confirm the new address with the user first. Needs a connected account.",
      inputSchema: z.object({
        slug: z.string().min(4).max(16).describe("The slug of the code (the part after scst.one/)."),
        url: z.string().min(1).max(2048).describe("The new destination web address."),
      }),
      annotations: {
        title: "Change where a code points",
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
      _meta: { securitySchemes: [{ type: "oauth2", scopes: [] }] },
    },
    guarded("update_destination", async (args, ctx: Ctx) => {
      const userId = userIdFrom(ctx.http?.authInfo);
      if (!userId) return needAccount("Changing a destination");
      const admin = createSupabaseAdminClient();
      const limited = await guardRate(admin, principalFor(userId));
      if (limited) return limited;
      const result = await updateAccountDestination(admin, userId, {
        slug: args.slug,
        destination: args.url,
        webRisk,
      });
      if (!result.ok) return errorResult(result.error);
      log("info", "mcp_destination_updated", { client: ctx.http?.authInfo?.clientId ?? "unknown" });
      return text(
        `${result.code.shortUrl} now redirects to ${result.code.destination} (was ${result.previousDestination}).`,
        {
          structuredContent: {
            slug: result.code.slug,
            short_url: result.code.shortUrl,
            destination: result.code.destination,
            previous_destination: result.previousDestination,
          },
        },
      );
    }),
  );
}
