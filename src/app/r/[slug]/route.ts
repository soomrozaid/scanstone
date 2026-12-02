import { NextResponse, after } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { classifyUserAgent } from "@/lib/ua";
import { log } from "@/lib/log";
import { envServer } from "@/config/env.server";
import { SLUG_PATTERN } from "@/lib/slug";
import { tryAgainResponse } from "@/lib/redirect-lookup";
import { effectiveRequestHost } from "@/lib/custom-domain/hostname";
import { platformHostsFromEnv } from "@/lib/custom-domain/platform";
import {
  decideRedirect,
  FOUND_REDIRECT_HEADERS,
  type RedirectDecision,
} from "@/lib/custom-domain/resolve";
import {
  findCodeBySlug,
  findCodeBySlugForOwner,
  findVerifiedCustomDomain,
} from "@/lib/custom-domain/lookup";

export const dynamic = "force-dynamic";

function notFoundResponse() {
  return new NextResponse("Not Found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

function responseFor(decision: RedirectDecision): Response {
  if (decision.type === "not-found") return notFoundResponse();
  if (decision.type === "missing-code" || decision.type === "unavailable") {
    return NextResponse.redirect(decision.location, 302);
  }
  return NextResponse.redirect(decision.location, {
    status: 302,
    headers: { ...FOUND_REDIRECT_HEADERS },
  });
}

/**
 * THE COVENANT LIVES HERE. This is the redirect fast path: look up the slug,
 * 302, and record the scan after the response is sent. No plan checks, no
 * entitlement gates, no cookies — a Scanstone redirect must never be blocked
 * by billing state. Guest links with no disabled_at follow the same path.
 *
 * On scst.one and the app domain, slug lookup stays globally unique and the
 * missing-code fallback is unchanged. On a verified custom host, only that
 * owner's slugs resolve. A failed lookup (after one retry) shows a 503
 * try-again page on every host; it never claims a working code is gone.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const hosts = platformHostsFromEnv();
  const classification = effectiveRequestHost({
    urlHostname: new URL(request.url).hostname,
    headerHost: request.headers.get("host"),
    forwardedHost: request.headers.get("x-forwarded-host"),
    ...hosts,
  });

  const appUrl = envServer.APP_URL;

  if (classification.kind === "platform" || classification.kind === "short") {
    if (!SLUG_PATTERN.test(slug)) {
      return responseFor(
        decideRedirect({ slug, hostKind: classification.kind, code: null, appUrl }),
      );
    }
    const admin = createSupabaseAdminClient();
    const code = await findCodeBySlug(admin, slug);
    if (code === "error") {
      log("error", "redirect_lookup_failed", { slug });
      return tryAgainResponse();
    }
    const decision = decideRedirect({
      slug,
      hostKind: classification.kind,
      code,
      appUrl,
    });
    maybeRecordScan(request, admin, slug, decision);
    return responseFor(decision);
  }

  if (classification.kind === "custom-candidate" && classification.hostname) {
    const admin = createSupabaseAdminClient();
    const domain = await findVerifiedCustomDomain(admin, classification.hostname);
    if (domain === "error") {
      log("error", "custom_domain_lookup_failed", {
        host: classification.hostname,
      });
      return tryAgainResponse();
    }
    if (!domain) return notFoundResponse();
    let code = null;
    if (SLUG_PATTERN.test(slug)) {
      const found = await findCodeBySlugForOwner(admin, slug, domain.user_id);
      if (found === "error") {
        log("error", "redirect_lookup_failed", { slug, custom: true });
        return tryAgainResponse();
      }
      code = found;
    }
    const decision = decideRedirect({
      slug,
      hostKind: "custom",
      domainOwnerId: domain.user_id,
      code,
      appUrl,
    });
    maybeRecordScan(request, admin, slug, decision);
    return responseFor(decision);
  }

  return notFoundResponse();
}

function maybeRecordScan(
  request: Request,
  admin: ReturnType<typeof createSupabaseAdminClient>,
  slug: string,
  decision: RedirectDecision,
) {
  if (decision.type !== "found") return;
  const codeId = decision.codeId;
  const headers = request.headers;
  // Fire-and-forget scan recording — never blocks or breaks the redirect.
  after(async () => {
    try {
      const { device, os } = classifyUserAgent(headers.get("user-agent"));
      if (device === "bot") return;
      const { error: rpcError } = await admin.rpc("record_scan", {
        p_code_id: codeId,
        p_country: headers.get("x-vercel-ip-country") ?? "unknown",
        p_region: headers.get("x-vercel-ip-country-region") ?? "",
        p_device: device,
        p_os: os,
        p_referer: headers.get("referer") ?? "",
      });
      if (rpcError)
        log("error", "scan_record_failed", { slug, error: rpcError.message });
    } catch (e) {
      log("error", "scan_record_threw", { slug, error: String(e) });
    }
  });
}
