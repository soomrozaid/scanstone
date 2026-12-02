import { beforeAll, describe, expect, it } from "vitest";
import { inflateSync } from "node:zlib";
import jsQR from "jsqr";
import {
  buildScanReports,
  claimAgentCodes,
  createCodeViaAgent,
  isValidClaimToken,
  mintClaimToken,
  updateAccountDestination,
} from "@/lib/mcp/agent-codes";
import { AGENT_NOTICE_VERSION, MCP_LIMITS } from "@/lib/mcp/constants";
import { hashGuestToken } from "@/lib/guest-cookie";
import { renderQRPng } from "@/lib/qr/png";
import { checkWebRisk } from "@/lib/web-risk";
import { claimUrl, qrImageUrl } from "@/lib/mcp/links";

beforeAll(() => {
  process.env.APP_URL ??= "http://localhost:3000";
});

type Call = { table: string; op: string; row?: Record<string, unknown>; filters: Array<[string, string, unknown]> };

function fakeAdmin(opts: {
  rate?: (key: string) => boolean | "error";
  counts?: (filters: Call["filters"]) => number;
  plan?: string;
  existing?: Record<string, unknown> | null;
  insertError?: { code: string; message: string } | null;
} = {}) {
  const calls: Call[] = [];
  const rateKeys: string[] = [];
  const result = (call: Call, head: boolean) => {
    if (call.table === "profiles") return { data: { plan: opts.plan ?? "free" }, error: null };
    if (call.op === "insert") {
      if (opts.insertError) return { data: null, error: opts.insertError };
      return { data: { id: "c0de0000-0000-0000-0000-000000000001", slug: call.row!.slug, created_at: "2026-11-28T00:00:00Z" }, error: null };
    }
    if (call.op === "update") {
      return { data: [{ id: "x", slug: "abcd2345", name: "n", destination_url: call.row!.destination_url ?? "https://e.com/", scan_count: 0, created_at: "" }], error: null };
    }
    if (head) return { data: null, count: opts.counts ? opts.counts(call.filters) : 0, error: null };
    return { data: opts.existing ?? null, error: null };
  };
  const builder = (table: string) => {
    const call: Call = { table, op: "select", filters: [] };
    let head = false;
    const chain: Record<string, unknown> = {};
    const add = (name: string) => (col: string, val: unknown) => {
      call.filters.push([name, col, val]);
      return chain;
    };
    Object.assign(chain, {
      select: (_cols?: string, o?: { head?: boolean }) => {
        if (o?.head) head = true;
        return chain;
      },
      insert: (row: Record<string, unknown>) => {
        call.op = "insert";
        call.row = row;
        return chain;
      },
      update: (row: Record<string, unknown>) => {
        call.op = "update";
        call.row = row;
        return chain;
      },
      eq: add("eq"),
      is: add("is"),
      in: add("in"),
      gte: add("gte"),
      or: (v: string) => {
        call.filters.push(["or", "", v]);
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      single: async () => {
        calls.push(call);
        const r = result(call, false);
        return call.op === "update" ? { data: (r.data as unknown[])[0], error: null } : r;
      },
      maybeSingle: async () => {
        calls.push(call);
        return result(call, false);
      },
      then: (resolve: (v: unknown) => void) => {
        calls.push(call);
        resolve(result(call, head));
      },
    });
    return chain;
  };
  return {
    calls,
    rateKeys,
    from: builder,
    rpc: async (_fn: string, args: Record<string, unknown>) => {
      const key = String(args.p_key);
      rateKeys.push(key);
      const r = opts.rate ? opts.rate(key) : true;
      return r === "error" ? { data: null, error: { message: "down" } } : { data: r, error: null };
    },
  };
}

const accepted = { noticeAccepted: true, noticeVersion: AGENT_NOTICE_VERSION };

describe("createCodeViaAgent (no account)", () => {
  it("refuses without the user's recorded yes", async () => {
    const admin = fakeAdmin();
    const r = await createCodeViaAgent(admin, { kind: "code", destination: "example.com" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("notice_required");
    const wrongVersion = await createCodeViaAgent(admin, { kind: "code", destination: "example.com", noticeAccepted: true, noticeVersion: "v1" });
    expect(wrongVersion.ok).toBe(false);
    expect(admin.calls.filter((c) => c.op === "insert")).toHaveLength(0);
  });

  it("creates a guest row with the agent notice version, time and a claim token", async () => {
    const admin = fakeAdmin();
    const at = new Date("2026-11-28T23:00:00Z");
    const r = await createCodeViaAgent(admin, { kind: "code", destination: "example.com/menu", acceptedAt: at, ...accepted });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.owner).toBe("guest");
    expect(isValidClaimToken(r.claimToken)).toBe(true);
    const insert = admin.calls.find((c) => c.op === "insert")!;
    expect(insert.row).toMatchObject({
      user_id: null,
      destination_url: "https://example.com/menu",
      guest_notice_version: AGENT_NOTICE_VERSION,
      guest_notice_accepted_at: at.toISOString(),
      guest_token_hash: hashGuestToken(r.claimToken!),
    });
    expect(admin.rateKeys).toEqual(
      expect.arrayContaining(["mcp_anon:global", "mcp_anon:domain:example.com", `mcp_anon:token:${hashGuestToken(r.claimToken!)}`]),
    );
  });

  it("reuses a valid claim token so codes share one claim link", async () => {
    const token = mintClaimToken();
    const r = await createCodeViaAgent(fakeAdmin(), { kind: "link", destination: "https://a.example", claimToken: token, ...accepted });
    expect(r.ok && r.claimToken).toBe(token);
    const bad = await createCodeViaAgent(fakeAdmin(), { kind: "link", destination: "https://a.example", claimToken: "nope", ...accepted });
    expect(bad.ok && bad.claimToken).not.toBe("nope");
  });

  it("stops at the per-domain cap and fails closed when the limiter errors", async () => {
    const capped = await createCodeViaAgent(fakeAdmin({ rate: (k) => !k.startsWith("mcp_anon:domain:") }), { kind: "code", destination: "x.example", ...accepted });
    expect(capped.ok).toBe(false);
    const down = await createCodeViaAgent(fakeAdmin({ rate: () => "error" }), { kind: "code", destination: "x.example", ...accepted });
    expect(down.ok).toBe(false);
  });

  it("stops at the unclaimed caps", async () => {
    const perToken = await createCodeViaAgent(
      fakeAdmin({ counts: (f) => (f.some(([, col]) => col === "guest_token_hash") ? MCP_LIMITS.unclaimedPerClaimToken : 0) }),
      { kind: "code", destination: "x.example", ...accepted },
    );
    expect(perToken.ok).toBe(false);
    const global = await createCodeViaAgent(
      fakeAdmin({ counts: (f) => (f.some(([, col]) => col === "guest_notice_version") ? MCP_LIMITS.unclaimedGlobal : 0) }),
      { kind: "code", destination: "x.example", ...accepted },
    );
    expect(global.ok).toBe(false);
    if (!global.ok) expect(global.reason).toBe("busy");
  });

  it("blocks unsafe and invalid destinations", async () => {
    const unsafe = await createCodeViaAgent(fakeAdmin(), {
      kind: "code",
      destination: "bad.example",
      webRisk: async () => ({ status: "unsafe", threats: ["MALWARE"] }),
      ...accepted,
    });
    expect(unsafe.ok).toBe(false);
    const local = await createCodeViaAgent(fakeAdmin(), { kind: "code", destination: "http://localhost:3000", ...accepted });
    expect(local.ok).toBe(false);
    const js = await createCodeViaAgent(fakeAdmin(), { kind: "code", destination: "javascript:alert(1)", ...accepted });
    expect(js.ok).toBe(false);
  });

  it("rejects bad colors", async () => {
    const r = await createCodeViaAgent(fakeAdmin(), { kind: "code", destination: "a.example", design: { fg: "red" }, ...accepted });
    expect(r.ok).toBe(false);
  });
});

describe("createCodeViaAgent (signed in)", () => {
  it("saves to the account without the notice and enforces the plan limit without pricing", async () => {
    const ok = await createCodeViaAgent(fakeAdmin({ counts: () => 3 }), { kind: "code", destination: "a.example", userId: "u1" });
    expect(ok.ok && ok.owner).toBe("account");
    const full = await createCodeViaAgent(fakeAdmin({ counts: () => 10 }), { kind: "code", destination: "a.example", userId: "u1" });
    expect(full.ok).toBe(false);
    if (!full.ok) {
      expect(full.reason).toBe("limit");
      expect(full.error).not.toMatch(/\$|pro\b|upgrade|price/i);
    }
  });
});

describe("updateAccountDestination", () => {
  const existing = { id: "id1", slug: "abcd2345", name: "n", destination_url: "https://old.example/", scan_count: 2, created_at: "" };
  it("updates an owned code", async () => {
    const r = await updateAccountDestination(fakeAdmin({ existing, counts: () => 2 }), "u1", { slug: "abcd2345", destination: "new.example" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.previousDestination).toBe("https://old.example/");
  });
  it("is locked when over the plan limit (links keep working)", async () => {
    const r = await updateAccountDestination(fakeAdmin({ existing, counts: () => 11 }), "u1", { slug: "abcd2345", destination: "new.example" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("locked");
  });
  it("can't touch codes it doesn't own", async () => {
    const r = await updateAccountDestination(fakeAdmin({ existing: null }), "u1", { slug: "abcd2345", destination: "new.example" });
    expect(r.ok).toBe(false);
  });
});

describe("claimAgentCodes", () => {
  it("moves only unclaimed, enabled rows for that token", async () => {
    const admin = fakeAdmin();
    const token = mintClaimToken();
    await claimAgentCodes(admin, { userId: "u1", claimToken: token });
    const update = admin.calls.find((c) => c.op === "update")!;
    expect(update.row).toEqual({ user_id: "u1", guest_token_hash: null });
    expect(update.filters).toEqual(
      expect.arrayContaining([["eq", "guest_token_hash", hashGuestToken(token)], ["is", "user_id", null], ["is", "disabled_at", null]]),
    );
    expect((await claimAgentCodes(admin, { userId: "u1", claimToken: "short" })).claimed).toBe(0);
  });
});

describe("buildScanReports", () => {
  it("summarises totals, days, countries and devices", () => {
    const now = new Date("2026-11-28T12:00:00Z");
    const [r] = buildScanReports(
      [{ id: "a", slug: "abcd2345", name: "Menu", destination_url: "https://e.com/", scan_count: 7, created_at: "" }],
      [
        { code_id: "a", scanned_at: "2026-11-28T10:00:00Z", country: "CA", device: "mobile" },
        { code_id: "a", scanned_at: "2026-11-27T10:00:00Z", country: "CA", device: "desktop" },
        { code_id: "a", scanned_at: "2026-11-27T11:00:00Z", country: "US", device: "mobile" },
        { code_id: "b", scanned_at: "2026-11-27T11:00:00Z", country: "US", device: "mobile" },
      ],
      30,
      now,
    );
    expect(r!.scanCount).toBe(7);
    expect(r!.scansInWindow).toBe(3);
    expect(r!.lastScanAt).toBe("2026-11-28T10:00:00Z");
    expect(r!.byDay).toEqual([
      { date: "2026-11-27", scans: 2 },
      { date: "2026-11-28", scans: 1 },
    ]);
    expect(r!.topCountries[0]).toEqual({ label: "CA", scans: 2 });
  });

  it("includes a scan from 40 days ago when the window is 365 days", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const [r] = buildScanReports(
      [{ id: "a", slug: "abcd2345", name: "Menu", destination_url: "https://e.com/", scan_count: 2, created_at: "" }],
      [
        { code_id: "a", scanned_at: "2026-12-01T10:00:00Z", country: "CA", device: "mobile" },
        { code_id: "a", scanned_at: "2026-10-22T10:00:00Z", country: "US", device: "desktop" },
      ],
      365,
      now,
    );
    expect(r!.windowDays).toBe(365);
    expect(r!.scansInWindow).toBe(2);
    expect(r!.byDay).toEqual([
      { date: "2026-10-22", scans: 1 },
      { date: "2026-12-01", scans: 1 },
    ]);
  });
});

function decodePng(buf: Buffer) {
  const width = buf.readUInt32BE(16);
  let offset = 8;
  const idat: Buffer[] = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    if (type === "IDAT") idat.push(buf.subarray(offset + 8, offset + 8 + len));
    offset += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const rgba = new Uint8ClampedArray(width * width * 4);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * (1 + width * 3) + 1 + x * 3;
      const o = (y * width + x) * 4;
      rgba[o] = raw[i]!;
      rgba[o + 1] = raw[i + 1]!;
      rgba[o + 2] = raw[i + 2]!;
      rgba[o + 3] = 255;
    }
  }
  return { width, rgba };
}

describe("renderQRPng", () => {
  it("produces a PNG that decodes to the short URL", () => {
    const png = renderQRPng("https://scst.one/abcd2345", { scale: 6 });
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    const { width, rgba } = decodePng(png);
    expect(jsQR(rgba, width, width)?.data).toBe("https://scst.one/abcd2345");
  });
});

describe("checkWebRisk", () => {
  it("is skipped without a key and reports threats with one", async () => {
    delete process.env.WEB_RISK_API_KEY;
    expect(await checkWebRisk("https://e.com")).toEqual({ status: "skipped" });
    process.env.WEB_RISK_API_KEY = "test";
    const unsafe = await checkWebRisk("https://e.com", (async () =>
      new Response(JSON.stringify({ threat: { threatTypes: ["MALWARE"] } }))) as typeof fetch);
    expect(unsafe).toEqual({ status: "unsafe", threats: ["MALWARE"] });
    const safe = await checkWebRisk("https://e.com", (async () => new Response("{}")) as typeof fetch);
    expect(safe).toEqual({ status: "safe" });
    const down = await checkWebRisk("https://e.com", (async () => new Response("x", { status: 500 })) as typeof fetch);
    expect(down).toEqual({ status: "error" });
    delete process.env.WEB_RISK_API_KEY;
  });
});

describe("links", () => {
  it("builds claim and image URLs", () => {
    expect(claimUrl("t")).toBe("http://localhost:3000/claim/t");
    expect(qrImageUrl("abcd2345", "png")).toBe("http://localhost:3000/api/qr/abcd2345.png");
    expect(qrImageUrl("abcd2345", "svg", { fg: "#112233", bg: "#ffffff" })).toBe(
      "http://localhost:3000/api/qr/abcd2345.svg?fg=112233",
    );
  });
});
