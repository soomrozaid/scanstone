import { randomBytes } from "crypto";
import { generateSlug, SLUG_PATTERN } from "@/lib/slug";
import { validateDestinationUrl, codeNameSchema, designSchema } from "@/lib/validate";
import { getShortUrl } from "@/lib/short-url";
import { hashGuestToken } from "@/lib/guest-cookie";
import { limitsFor } from "@/lib/plans";
import { fetchPlanAndSlots } from "@/lib/profile-limits";
import { brandingAllowed, BRANDING_PRO_ERROR } from "@/lib/qr/branding";
import type { GuestAdmin } from "@/lib/guest-links";
import type { WebRiskVerdict } from "@/lib/web-risk";
import {
  AGENT_NOTICE_VERSION,
  CLAIM_TOKEN_PATTERN,
  DAY_SECONDS,
  MCP_LIMITS,
} from "@/lib/mcp/constants";

export type Admin = GuestAdmin;

export type CodeKind = "code" | "link";

export type CodeSummary = {
  id: string;
  slug: string;
  name: string;
  destination: string;
  shortUrl: string;
  scanCount: number;
  createdAt?: string;
};

export type CreateFailure = {
  ok: false;
  reason: "notice_required" | "invalid" | "limit" | "unsafe" | "busy" | "error";
  error: string;
};

export type CreateResult =
  | {
      ok: true;
      owner: "account" | "guest";
      code: CodeSummary;
      design: {
        fg: string;
        bg: string;
        shape: "square" | "rounded" | "dot";
        eye?: "square" | "rounded" | "circle";
        frame?: "none" | "border" | "banner";
        caption?: string;
      };
      claimToken?: string;
    }
  | CreateFailure;

export type CreateInput = {
  kind: CodeKind;
  destination: string;
  name?: string;
  design?: {
    fg?: string;
    bg?: string;
    shape?: string;
    eye?: string;
    frame?: string;
    caption?: string;
  };
  userId?: string | null;
  claimToken?: string;
  noticeAccepted?: boolean;
  noticeVersion?: string;
  acceptedAt?: Date;
  webRisk?: (url: string) => Promise<WebRiskVerdict>;
};

export function isValidClaimToken(token: unknown): token is string {
  return typeof token === "string" && CLAIM_TOKEN_PATTERN.test(token);
}

export function mintClaimToken(): string {
  return randomBytes(32).toString("base64url");
}

async function hit(admin: Admin, key: string, max: number, windowSeconds: number) {
  const { data, error } = await admin.rpc("hit_rate_limit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  // Fail closed: a broken limiter must not open anonymous creation.
  if (error) return false;
  return data === true;
}

export async function createCodeViaAgent(admin: Admin, input: CreateInput): Promise<CreateResult> {
  const dest = validateDestinationUrl(input.destination ?? "");
  if (!dest.ok) return { ok: false, reason: "invalid", error: dest.error };
  const host = new URL(dest.url).hostname.toLowerCase();

  const name = codeNameSchema.safeParse(
    input.name && input.name.trim() ? input.name : host.slice(0, 80),
  );
  if (!name.success) {
    return { ok: false, reason: "invalid", error: name.error.issues[0]?.message ?? "Invalid name." };
  }

  const designParsed = designSchema.safeParse(input.kind === "link" ? {} : (input.design ?? {}));
  if (!designParsed.success) {
    return {
      ok: false,
      reason: "invalid",
      error: "Colors must be #rrggbb. Shape must be square, rounded or dot. Frame, caption and corner style follow the same rules as the dashboard.",
    };
  }
  // Center logos are uploaded in the dashboard only; an agent can't point a
  // code at a stored file.
  const { logo: _logo, ...design } = designParsed.data;
  void _logo;

  const isGuest = !input.userId;
  if (isGuest && !(input.noticeAccepted === true && input.noticeVersion === AGENT_NOTICE_VERSION)) {
    return {
      ok: false,
      reason: "notice_required",
      error:
        "Show the user the no-account notice and get a clear yes first, then call again with user_accepted_notice=true and notice_version=\"" +
        AGENT_NOTICE_VERSION +
        "\".",
    };
  }

  if (input.webRisk) {
    const verdict = await input.webRisk(dest.url);
    if (verdict.status === "unsafe") {
      return {
        ok: false,
        reason: "unsafe",
        error: "That destination is flagged as unsafe, so Scanstone won't link to it.",
      };
    }
  }

  let userId: string | null = null;
  let tokenHash: string | null = null;
  let claimToken: string | undefined;

  if (!isGuest) {
    userId = input.userId!;
    const profile = await fetchPlanAndSlots(admin, userId);
    const limits = limitsFor(profile?.plan, profile?.extra_code_slots);
    if (!brandingAllowed({ pro: profile?.plan === "pro", next: design })) {
      return { ok: false, reason: "invalid", error: BRANDING_PRO_ERROR };
    }
    const { count, error } = await admin
      .from("qr_codes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);
    if (error || count === null || count === undefined) {
      return { ok: false, reason: "error", error: "Couldn't check the account's code limit. Try again." };
    }
    if (count >= limits.maxCodes) {
      return {
        ok: false,
        reason: "limit",
        error: `This account already has ${count} of its ${limits.maxCodes} codes and short links. Existing links keep working. The user can remove one in the Scanstone dashboard to make room.`,
      };
    }
  } else {
    if (!brandingAllowed({ pro: false, next: design })) {
      return { ok: false, reason: "invalid", error: BRANDING_PRO_ERROR };
    }
    claimToken = isValidClaimToken(input.claimToken) ? input.claimToken : mintClaimToken();
    tokenHash = hashGuestToken(claimToken);

    const { count: tokenCount, error: tokenErr } = await admin
      .from("qr_codes")
      .select("id", { count: "exact", head: true })
      .eq("guest_token_hash", tokenHash)
      .is("user_id", null);
    if (tokenErr || tokenCount === null || tokenCount === undefined) {
      return { ok: false, reason: "error", error: "Couldn't create the code. Try again." };
    }
    if (tokenCount >= MCP_LIMITS.unclaimedPerClaimToken) {
      return {
        ok: false,
        reason: "limit",
        error: `This claim link already holds ${tokenCount} codes, the most allowed without an account. Ask the user to save them to a free account first.`,
      };
    }

    const { count: globalCount, error: globalErr } = await admin
      .from("qr_codes")
      .select("id", { count: "exact", head: true })
      .is("user_id", null)
      .eq("guest_notice_version", AGENT_NOTICE_VERSION);
    if (globalErr || globalCount === null || globalCount === undefined) {
      return { ok: false, reason: "error", error: "Couldn't create the code. Try again." };
    }
    if (globalCount >= MCP_LIMITS.unclaimedGlobal) {
      return {
        ok: false,
        reason: "busy",
        error: "Creating codes without an account is paused right now. The user can sign in to a free Scanstone account and connect it to keep going.",
      };
    }

    const checks: Array<[string, number]> = [
      ["mcp_anon:global", MCP_LIMITS.anonGlobalDaily],
      [`mcp_anon:domain:${host}`, MCP_LIMITS.anonPerDomainDaily],
      [`mcp_anon:token:${tokenHash}`, MCP_LIMITS.anonPerClaimTokenDaily],
    ];
    for (const [key, max] of checks) {
      if (!(await hit(admin, key, max, DAY_SECONDS))) {
        return {
          ok: false,
          reason: "limit",
          error:
            "The daily limit for codes made without an account has been reached. Try again tomorrow, or have the user connect a free Scanstone account.",
        };
      }
    }
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = generateSlug();
    const row: Record<string, unknown> = {
      user_id: userId,
      slug,
      name: name.data,
      destination_url: dest.url,
      design,
    };
    if (isGuest) {
      row.guest_token_hash = tokenHash;
      row.guest_notice_accepted_at = (input.acceptedAt ?? new Date()).toISOString();
      row.guest_notice_version = AGENT_NOTICE_VERSION;
    }
    const { data, error } = await admin
      .from("qr_codes")
      .insert(row)
      .select("id, slug, created_at")
      .single();
    if (data?.slug) {
      return {
        ok: true,
        owner: isGuest ? "guest" : "account",
        code: {
          id: data.id,
          slug: data.slug,
          name: name.data,
          destination: dest.url,
          shortUrl: getShortUrl(data.slug),
          scanCount: 0,
          createdAt: data.created_at,
        },
        design,
        claimToken,
      };
    }
    if (error && error.code !== "23505") break;
  }
  return { ok: false, reason: "error", error: "Couldn't create the code. Try again." };
}

type CodeRow = {
  id: string;
  slug: string;
  name: string;
  destination_url: string;
  scan_count: number | null;
  created_at: string;
  disabled_at?: string | null;
};

function toSummary(row: CodeRow): CodeSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    destination: row.destination_url,
    shortUrl: getShortUrl(row.slug),
    scanCount: Number(row.scan_count ?? 0),
    createdAt: row.created_at,
  };
}

export type ScanReport = CodeSummary & {
  windowDays: number;
  scansInWindow: number;
  lastScanAt: string | null;
  byDay: Array<{ date: string; scans: number }>;
  topCountries: Array<{ label: string; scans: number }>;
  devices: Array<{ label: string; scans: number }>;
};

type ScanRow = { code_id: string; scanned_at: string; country: string | null; device: string | null };

function tally(values: Array<string | null>, top = 5) {
  const counts = new Map<string, number>();
  for (const v of values) {
    const key = v && v.trim() ? v : "unknown";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([label, scans]) => ({ label, scans }));
}

export function buildScanReports(
  codes: CodeRow[],
  scans: ScanRow[],
  windowDays: number,
  now = new Date(),
): ScanReport[] {
  const minDay = Number.isFinite(windowDays)
    ? new Date(now.getTime() - windowDays * 86400_000).toISOString().slice(0, 10)
    : null;
  return codes.map((code) => {
    const mine = scans.filter((s) => s.code_id === code.id);
    const dayCounts = new Map<string, number>();
    for (const s of mine) {
      const day = s.scanned_at.slice(0, 10);
      if (minDay && day < minDay) continue;
      dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
    }
    const byDay = [...dayCounts.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([date, count]) => ({ date, scans: count }));
    const latest = mine.reduce<string | null>(
      (acc, s) => (!acc || s.scanned_at > acc ? s.scanned_at : acc),
      null,
    );
    const oldest = mine.reduce<string | null>(
      (acc, s) => (!acc || s.scanned_at < acc ? s.scanned_at : acc),
      null,
    );
    const reportedWindow = Number.isFinite(windowDays)
      ? windowDays
      : oldest
        ? Math.max(1, Math.ceil((now.getTime() - new Date(oldest).getTime()) / 86400_000))
        : 0;
    return {
      ...toSummary(code),
      windowDays: reportedWindow,
      scansInWindow: mine.length,
      lastScanAt: latest,
      byDay,
      topCountries: tally(mine.map((s) => s.country)),
      devices: tally(mine.map((s) => s.device)),
    };
  });
}

const CODE_COLUMNS = "id, slug, name, destination_url, scan_count, created_at, disabled_at";
const SCAN_CAP = 5000;

async function scansFor(admin: Admin, ids: string[], windowDays: number): Promise<ScanRow[]> {
  if (!ids.length) return [];
  let query = admin
    .from("scans")
    .select("code_id, scanned_at, country, device")
    .in("code_id", ids);
  if (Number.isFinite(windowDays)) {
    const cutoff = new Date(Date.now() - windowDays * 86400_000).toISOString();
    query = query.gte("scanned_at", cutoff);
  }
  const { data } = await query
    .order("scanned_at", { ascending: false })
    .limit(SCAN_CAP);
  return (data as ScanRow[] | null) ?? [];
}

/** Scan reports for codes still held by a claim token (not yet saved to an account). */
export async function guestScanReports(
  admin: Admin,
  claimToken: string,
  slug?: string,
): Promise<ScanReport[]> {
  let query = admin
    .from("qr_codes")
    .select(CODE_COLUMNS)
    .eq("guest_token_hash", hashGuestToken(claimToken))
    .is("user_id", null);
  if (slug) query = query.eq("slug", slug);
  const { data } = await query.order("created_at", { ascending: false }).limit(MCP_LIMITS.unclaimedPerClaimToken);
  const codes = (data as CodeRow[] | null) ?? [];
  return buildScanReports(codes, await scansFor(admin, codes.map((c) => c.id), 30), 30);
}

async function planFor(admin: Admin, userId: string) {
  const data = await fetchPlanAndSlots(admin, userId);
  return limitsFor(data.plan, data.extra_code_slots);
}

export async function accountScanReports(
  admin: Admin,
  userId: string,
  slug?: string,
): Promise<ScanReport[]> {
  const limits = await planFor(admin, userId);
  const windowDays = limits.historyDays;
  let query = admin.from("qr_codes").select(CODE_COLUMNS).eq("user_id", userId);
  if (slug) query = query.eq("slug", slug);
  const { data } = await query.order("created_at", { ascending: false }).limit(slug ? 1 : 20);
  const codes = (data as CodeRow[] | null) ?? [];
  return buildScanReports(codes, await scansFor(admin, codes.map((c) => c.id), windowDays), windowDays);
}

export async function listAccountCodes(
  admin: Admin,
  userId: string,
  opts: { limit?: number; search?: string } = {},
): Promise<{ codes: CodeSummary[]; total: number; maxCodes: number }> {
  const limits = await planFor(admin, userId);
  const limit = Math.max(1, Math.min(100, opts.limit ?? 25));
  let query = admin
    .from("qr_codes")
    .select(CODE_COLUMNS, { count: "exact" })
    .eq("user_id", userId);
  const search = opts.search?.trim().replace(/[%_,()]/g, " ").slice(0, 80);
  if (search) query = query.or(`name.ilike.%${search}%,destination_url.ilike.%${search}%`);
  const { data, count } = await query.order("created_at", { ascending: false }).limit(limit);
  return {
    codes: ((data as CodeRow[] | null) ?? []).map(toSummary),
    total: Number(count ?? 0),
    maxCodes: limits.maxCodes,
  };
}

export type UpdateResult =
  | { ok: true; code: CodeSummary; previousDestination: string }
  | { ok: false; reason: "not_found" | "invalid" | "locked" | "unsafe" | "error"; error: string };

export async function updateAccountDestination(
  admin: Admin,
  userId: string,
  input: { slug: string; destination: string; webRisk?: (url: string) => Promise<WebRiskVerdict> },
): Promise<UpdateResult> {
  const slug = input.slug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(slug)) return { ok: false, reason: "not_found", error: "No code with that slug in this account." };
  const dest = validateDestinationUrl(input.destination ?? "");
  if (!dest.ok) return { ok: false, reason: "invalid", error: dest.error };

  const { data: existing } = await admin
    .from("qr_codes")
    .select(CODE_COLUMNS)
    .eq("user_id", userId)
    .eq("slug", slug)
    .maybeSingle();
  if (!existing) return { ok: false, reason: "not_found", error: "No code with that slug in this account." };

  const limits = await planFor(admin, userId);
  const { count } = await admin
    .from("qr_codes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if ((count ?? 0) > limits.maxCodes) {
    return {
      ok: false,
      reason: "locked",
      error: `This account has more codes than its plan's ${limits.maxCodes}, so destinations can't be changed right now. Every link keeps working. Removing a code in the Scanstone dashboard unlocks editing.`,
    };
  }

  if (input.webRisk) {
    const verdict = await input.webRisk(dest.url);
    if (verdict.status === "unsafe") {
      return { ok: false, reason: "unsafe", error: "That destination is flagged as unsafe, so Scanstone won't link to it." };
    }
  }

  const { data, error } = await admin
    .from("qr_codes")
    .update({ destination_url: dest.url })
    .eq("id", existing.id)
    .eq("user_id", userId)
    .select(CODE_COLUMNS)
    .single();
  if (error || !data) return { ok: false, reason: "error", error: "Couldn't save the new destination. Try again." };
  return { ok: true, code: toSummary(data as CodeRow), previousDestination: existing.destination_url };
}

/** Rolling-hour cap on tool calls per claim token or account. */
export async function allowToolCall(admin: Admin, principal: string): Promise<boolean> {
  return hit(admin, `mcp_tool:${principal}`, MCP_LIMITS.toolCallsPerHour, 60 * 60);
}

/** Move a claim token's unclaimed codes onto an account, keeping slug and scans. */
export async function claimAgentCodes(
  admin: Admin,
  input: { userId: string; claimToken: string },
): Promise<{ claimed: number }> {
  if (!isValidClaimToken(input.claimToken)) return { claimed: 0 };
  const { data, error } = await admin
    .from("qr_codes")
    .update({ user_id: input.userId, guest_token_hash: null })
    .eq("guest_token_hash", hashGuestToken(input.claimToken))
    .is("user_id", null)
    .is("disabled_at", null)
    .select("id");
  if (error) return { claimed: 0 };
  return { claimed: data?.length ?? 0 };
}

export async function unclaimedCodesForToken(admin: Admin, claimToken: string): Promise<CodeSummary[]> {
  if (!isValidClaimToken(claimToken)) return [];
  const { data } = await admin
    .from("qr_codes")
    .select(CODE_COLUMNS)
    .eq("guest_token_hash", hashGuestToken(claimToken))
    .is("user_id", null)
    .is("disabled_at", null)
    .order("created_at", { ascending: false })
    .limit(MCP_LIMITS.unclaimedPerClaimToken);
  return ((data as CodeRow[] | null) ?? []).map(toSummary);
}
