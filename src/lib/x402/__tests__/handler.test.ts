import { beforeEach, describe, expect, it, vi } from "vitest";
import { readX402Config, type X402Config } from "@/lib/x402/config";
import {
  FacilitatorUnavailableError,
  type Facilitator,
} from "@/lib/x402/facilitator";
import {
  handleGet,
  handleOptions,
  handlePost,
  type X402Deps,
} from "@/lib/x402/handler";
import {
  buildRequirements,
  decodeHeader,
  encodeHeader,
  type PaymentPayload,
  type PaymentRequired,
  type SettleResponse,
} from "@/lib/x402/protocol";
import { EXAMPLE_REQUEST } from "@/lib/x402/discovery";
import type { CreateResult } from "@/lib/mcp/agent-codes";

const WALLET = "0x1111111111111111111111111111111111111111";
const CLAIM_TOKEN = "A".repeat(43);

function enabledConfig(): X402Config {
  const cfg = readX402Config({
    X402_PAY_TO_ADDRESS: WALLET,
    X402_FACILITATOR_URL: "https://facilitator.example.com",
  });
  if (!cfg.enabled) throw new Error(cfg.reason);
  return cfg;
}

const createdOk: CreateResult = {
  ok: true,
  owner: "guest",
  code: {
    id: "c0de0000-0000-0000-0000-000000000001",
    slug: "k7x2m9qa",
    name: "Front window menu",
    destination: "https://example.com/menu",
    shortUrl: "https://scst.one/k7x2m9qa",
    scanCount: 0,
  },
  design: { fg: "#1c1917", bg: "#ffffff", shape: "square" },
  claimToken: CLAIM_TOKEN,
};

const settledOk: SettleResponse = {
  success: true,
  transaction: "0xabc123",
  network: "eip155:8453",
  payer: "0xpayer",
};

function signedPayment(
  config = enabledConfig(),
  overrides: Partial<PaymentPayload["accepted"]> = {},
): string {
  const payload: PaymentPayload = {
    x402Version: 2,
    accepted: { ...buildRequirements(config), ...overrides },
    payload: {
      signature: "0xsig",
      authorization: { from: "0xpayer", to: WALLET, value: config.amount },
    },
  };
  return encodeHeader(payload);
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://www.scanstone.ca/api/x402/qr-code", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function setup(
  over: Partial<{
    config: X402Config | ReturnType<typeof readX402Config>;
    verify: Facilitator["verify"];
    settle: Facilitator["settle"];
    createCode: X402Deps["createCode"];
  }> = {},
) {
  const order: string[] = [];
  const verify = vi.fn(
    over.verify ??
      (async () => {
        order.push("verify");
        return { isValid: true, payer: "0xpayer" };
      }),
  );
  const settle = vi.fn(
    over.settle ??
      (async () => {
        order.push("settle");
        return settledOk;
      }),
  );
  const createCode = vi.fn(
    over.createCode ??
      (async () => {
        order.push("create");
        return createdOk;
      }),
  );
  const updates: Array<{ row: Record<string, unknown>; id: unknown }> = [];
  const admin = {
    rpc: vi.fn(),
    from: vi.fn(() => ({
      update: (row: Record<string, unknown>) => ({
        eq: async (_col: string, id: unknown) => {
          updates.push({ row, id });
          return { error: null };
        },
      }),
    })),
  };
  const deps: X402Deps = {
    config: () => over.config ?? enabledConfig(),
    facilitator: () => ({ verify, settle }),
    admin: () => admin as unknown as ReturnType<X402Deps["admin"]>,
    createCode: createCode as unknown as X402Deps["createCode"],
    webRisk: async () => ({ status: "skipped" }),
  };
  return { deps, verify, settle, createCode, updates, order };
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("when x402 is not configured", () => {
  it("answers 503 and never calls the facilitator or creates anything", async () => {
    const t = setup({ config: readX402Config({}) });
    const res = await handlePost(
      post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": signedPayment() }),
      t.deps,
    );
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toBe("x402_not_configured");
    expect(JSON.stringify(body)).not.toMatch(/X402_PAY_TO_ADDRESS/);
    expect(res.headers.get("PAYMENT-REQUIRED")).toBeNull();
    expect(t.verify).not.toHaveBeenCalled();
    expect(t.createCode).not.toHaveBeenCalled();
    expect((await handleGet(t.deps)).status).toBe(503);
  });
});

describe("the 402 challenge", () => {
  it("quotes USDC on Base to the configured wallet, in the header and the body", async () => {
    const t = setup();
    const res = await handlePost(post(EXAMPLE_REQUEST), t.deps);
    expect(res.status).toBe(402);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");

    const body = (await res.json()) as PaymentRequired;
    const header = decodeHeader<PaymentRequired>(
      res.headers.get("PAYMENT-REQUIRED")!,
    );
    expect(header).toEqual(body);
    expect(body.x402Version).toBe(2);
    expect(body.resource.url).toBe("http://localhost:3000/api/x402/qr-code");
    expect(body.accepts).toEqual([
      {
        scheme: "exact",
        network: "eip155:8453",
        asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        amount: "1000000",
        payTo: WALLET,
        maxTimeoutSeconds: 300,
        extra: { name: "USD Coin", version: "2" },
      },
    ]);
    expect(body.extensions).toHaveProperty("bazaar.info.input.method", "POST");
    expect(t.verify).not.toHaveBeenCalled();
    expect(t.createCode).not.toHaveBeenCalled();
  });

  it("is the same on GET, so discovery tools can read the price", async () => {
    const res = await handleGet(setup().deps);
    expect(res.status).toBe(402);
    expect(res.headers.get("PAYMENT-REQUIRED")).toBeTruthy();
  });

  it("uses the configured price", async () => {
    const config = readX402Config({
      X402_PAY_TO_ADDRESS: WALLET,
      X402_PRICE_USD: "0.05",
      X402_FACILITATOR_URL: "https://f.example.com",
    });
    const body = (await (
      await handlePost(post(EXAMPLE_REQUEST), setup({ config }).deps)
    ).json()) as PaymentRequired;
    expect(body.accepts[0]!.amount).toBe("50000");
  });

  it("answers CORS preflight and exposes the payment headers", () => {
    const res = handleOptions();
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Headers")).toContain(
      "PAYMENT-SIGNATURE",
    );
    expect(res.headers.get("Access-Control-Expose-Headers")).toContain(
      "PAYMENT-RESPONSE",
    );
  });
});

describe("rejecting payments", () => {
  it("re-quotes when the payment header is not valid base64 JSON", async () => {
    const t = setup();
    const res = await handlePost(
      post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": "%%%not-base64" }),
      t.deps,
    );
    expect(res.status).toBe(402);
    expect(((await res.json()) as PaymentRequired).error).toBe(
      "invalid_payment_header",
    );
    expect(t.verify).not.toHaveBeenCalled();
  });

  it("re-quotes when the signed payment asks for a different amount or wallet", async () => {
    for (const bad of [
      { amount: "1" },
      { payTo: "0x2222222222222222222222222222222222222222" },
      { network: "eip155:1" },
    ]) {
      const t = setup();
      const res = await handlePost(
        post(EXAMPLE_REQUEST, {
          "PAYMENT-SIGNATURE": signedPayment(undefined, bad),
        }),
        t.deps,
      );
      expect(res.status).toBe(402);
      expect(((await res.json()) as PaymentRequired).error).toBe(
        "payment_does_not_match_requirements",
      );
      expect(t.verify).not.toHaveBeenCalled();
      expect(t.createCode).not.toHaveBeenCalled();
    }
  });

  it("rejects a payment the facilitator says is invalid, without creating a code or settling", async () => {
    const t = setup({
      verify: async () => ({
        isValid: false,
        invalidReason: "insufficient_funds",
      }),
    });
    const res = await handlePost(
      post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": signedPayment() }),
      t.deps,
    );
    expect(res.status).toBe(402);
    const body = (await res.json()) as PaymentRequired;
    expect(body.error).toBe("insufficient_funds");
    expect(body.accepts).toHaveLength(1);
    expect(t.createCode).not.toHaveBeenCalled();
    expect(t.settle).not.toHaveBeenCalled();
  });

  it("answers 400 for a bad body before asking the facilitator anything", async () => {
    for (const bad of [
      "not json",
      {},
      { url: "" },
      { url: "https://a.com", foreground: "red" },
    ]) {
      const t = setup();
      const res = await handlePost(post(bad), t.deps);
      expect(res.status).toBe(402); // no payment header yet: still just a quote
      const paid = await handlePost(
        post(bad, { "PAYMENT-SIGNATURE": signedPayment() }),
        t.deps,
      );
      expect(paid.status).toBe(400);
      expect((await paid.json()).settled).toBe(false);
      expect(t.verify).not.toHaveBeenCalled();
    }
  });
});

describe("a valid payment", () => {
  it("verifies, creates the code, then settles, and returns the receipt header", async () => {
    const t = setup();
    const res = await handlePost(
      post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": signedPayment() }),
      t.deps,
    );

    expect(res.status).toBe(200);
    expect(t.order).toEqual(["verify", "create", "settle"]);
    expect(
      decodeHeader<SettleResponse>(res.headers.get("PAYMENT-RESPONSE")!),
    ).toEqual(settledOk);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");

    const body = await res.json();
    expect(body).toMatchObject({
      short_url: "https://scst.one/k7x2m9qa",
      slug: "k7x2m9qa",
      destination: "https://example.com/menu",
      qr_svg_url: "http://localhost:3000/api/qr/k7x2m9qa.svg",
      qr_png_url: "http://localhost:3000/api/qr/k7x2m9qa.png",
      claim_token: CLAIM_TOKEN,
      claim_url: `http://localhost:3000/claim/${CLAIM_TOKEN}`,
      saved_to_account: false,
      redirect_expires: false,
      scans_tracked: true,
      payment: {
        transaction: "0xabc123",
        network: "eip155:8453",
        payer: "0xpayer",
      },
    });
    expect(body.svg_markup).toMatch(/^<svg[\s\S]*<\/svg>\s*$/);
    expect(t.updates).toHaveLength(0);
  });

  it("makes a guest code with the buyer's notice answer and design, using the existing helper", async () => {
    const t = setup();
    await handlePost(
      post(
        {
          ...EXAMPLE_REQUEST,
          foreground: "#112233",
          shape: "dot",
          claim_token: CLAIM_TOKEN,
          include_svg_markup: false,
        },
        { "PAYMENT-SIGNATURE": signedPayment() },
      ),
      t.deps,
    );
    const [, input] = t.createCode.mock.calls[0]!;
    expect(input).toMatchObject({
      kind: "code",
      destination: "https://example.com/menu",
      name: "Front window menu",
      userId: null,
      claimToken: CLAIM_TOKEN,
      noticeAccepted: true,
      noticeVersion: "v1-agent",
      design: { fg: "#112233", shape: "dot" },
    });
    expect(typeof input.webRisk).toBe("function");
  });

  it("omits the SVG markup when asked", async () => {
    const t = setup();
    const res = await handlePost(
      post(
        { ...EXAMPLE_REQUEST, include_svg_markup: false },
        { "PAYMENT-SIGNATURE": signedPayment() },
      ),
      t.deps,
    );
    expect((await res.json()).svg_markup).toBeUndefined();
  });
});

describe("failures after payment is verified", () => {
  it.each([
    ["unsafe", 422],
    ["limit", 429],
    ["notice_required", 400],
    ["invalid", 400],
    ["busy", 503],
    ["error", 500],
  ] as const)(
    "a %s result from code creation is %i and is never settled",
    async (reason, status) => {
      const t = setup({
        createCode: async () => ({ ok: false, reason, error: "nope" }),
      });
      const res = await handlePost(
        post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": signedPayment() }),
        t.deps,
      );
      expect(res.status).toBe(status);
      expect(await res.json()).toMatchObject({ error: reason, settled: false });
      expect(t.settle).not.toHaveBeenCalled();
    },
  );

  it("disables the new code and re-quotes when settlement is refused", async () => {
    const failed: SettleResponse = {
      success: false,
      errorReason: "transaction_failed",
      transaction: "",
      network: "eip155:8453",
    };
    const t = setup({ settle: async () => failed });
    const res = await handlePost(
      post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": signedPayment() }),
      t.deps,
    );

    expect(res.status).toBe(402);
    expect(((await res.json()) as PaymentRequired).error).toBe(
      "transaction_failed",
    );
    expect(
      decodeHeader<SettleResponse>(res.headers.get("PAYMENT-RESPONSE")!),
    ).toEqual(failed);
    expect(t.updates).toHaveLength(1);
    expect(t.updates[0]!.id).toBe(createdOk.ok && createdOk.code.id);
    expect(typeof t.updates[0]!.row.disabled_at).toBe("string");
  });

  it("disables the new code and answers 502 when settlement errors out", async () => {
    const t = setup({
      settle: async () => {
        throw new FacilitatorUnavailableError("timeout");
      },
    });
    const res = await handlePost(
      post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": signedPayment() }),
      t.deps,
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({
      error: "settlement_unavailable",
      settled: false,
    });
    expect(t.updates).toHaveLength(1);
  });

  it("answers 502 and creates nothing when the facilitator is down at verify time", async () => {
    const t = setup({
      verify: async () => {
        throw new FacilitatorUnavailableError("down");
      },
    });
    const res = await handlePost(
      post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": signedPayment() }),
      t.deps,
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({
      error: "facilitator_unavailable",
      settled: false,
    });
    expect(t.createCode).not.toHaveBeenCalled();
    expect(t.settle).not.toHaveBeenCalled();
  });

  it("does not leak an unexpected error", async () => {
    const t = setup({
      createCode: async () => {
        throw new Error("db password is hunter2");
      },
    });
    const res = await handlePost(
      post(EXAMPLE_REQUEST, { "PAYMENT-SIGNATURE": signedPayment() }),
      t.deps,
    );
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("hunter2");
    expect(t.settle).not.toHaveBeenCalled();
  });
});
