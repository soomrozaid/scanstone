import { PLANS } from "@/lib/plans";
import { log } from "@/lib/log";
import { getShortUrl } from "@/lib/short-url";
import {
  firstScanEmail,
  planLimit10Email,
  planLimit8Email,
  type EmailKind,
  type RenderedEmail,
} from "@/lib/email/templates";

/** Heads-up threshold. The at-limit email goes out at PLANS.free.maxCodes. */
export const PLAN_LIMIT_WARNING_AT = 8;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };

export interface LifecycleDeps {
  admin: Db;
  appUrl: string;
  enabled: () => boolean;
  send: (email: RenderedEmail & { to: string; idempotencyKey: string }) => Promise<boolean>;
}

/**
 * Dedupe: one row per (user, kind) in public.lifecycle_emails. Inserting the
 * row IS the claim; a unique violation (23505) means it was already claimed or
 * sent. If the send then fails, the claim is released so a later event retries.
 */
async function claim(
  deps: LifecycleDeps,
  userId: string,
  kind: EmailKind,
  codeId: string | null,
): Promise<boolean> {
  const { error } = await deps.admin
    .from("lifecycle_emails")
    .insert({ user_id: userId, kind, code_id: codeId });
  if (!error) return true;
  if (error.code !== "23505") {
    log("error", "lifecycle_claim_failed", { kind, code: error.code });
  }
  return false;
}

async function release(deps: LifecycleDeps, userId: string, kind: EmailKind) {
  await deps.admin
    .from("lifecycle_emails")
    .delete()
    .eq("user_id", userId)
    .eq("kind", kind);
}

async function deliver(
  deps: LifecycleDeps,
  userId: string,
  kind: EmailKind,
  codeId: string | null,
  to: string,
  email: RenderedEmail,
): Promise<boolean> {
  if (!(await claim(deps, userId, kind, codeId))) return false;
  const sent = await deps.send({
    ...email,
    to,
    idempotencyKey: `${kind}:${userId}`,
  });
  if (!sent) {
    await release(deps, userId, kind);
    return false;
  }
  log("info", "product_email_sent", { kind, user: userId });
  return true;
}

/**
 * Call after a code or short link is added to a signed-in account. Sends the
 * 8/10 heads-up or the 10/10 at-limit email to Free users, once each. Never
 * throws and never blocks the caller's response when run inside after().
 */
export async function notifyPlanLimit(
  deps: LifecycleDeps,
  userId: string,
): Promise<void> {
  try {
    if (!deps.enabled()) return;
    const { data: profile } = await deps.admin
      .from("profiles")
      .select("plan, email")
      .eq("id", userId)
      .maybeSingle();
    if (!profile?.email || profile.plan === "pro") return;

    const { count } = await deps.admin
      .from("qr_codes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);
    if (typeof count !== "number") return;

    const max = PLANS.free.maxCodes;
    if (count >= max) {
      await deliver(deps, userId, "plan_limit_10", null, profile.email, planLimit10Email({ appUrl: deps.appUrl }));
    } else if (count >= PLAN_LIMIT_WARNING_AT) {
      await deliver(deps, userId, "plan_limit_8", null, profile.email, planLimit8Email({ appUrl: deps.appUrl }));
    }
  } catch (error) {
    log("error", "plan_limit_email_threw", { error: String(error) });
  }
}

/**
 * Call after a scan is recorded. Emails the owner once per account, only when
 * this was the first scan across all of their codes. Never throws.
 */
export async function notifyFirstScan(
  deps: LifecycleDeps,
  codeId: string,
): Promise<void> {
  try {
    if (!deps.enabled()) return;
    const { data: code } = await deps.admin
      .from("qr_codes")
      .select("id, slug, name, user_id, scan_count")
      .eq("id", codeId)
      .maybeSingle();
    // Guest links have no owner and nobody to email. A code with more than one
    // scan is past its first.
    if (!code?.user_id || Number(code.scan_count) !== 1) return;

    const { data: all } = await deps.admin
      .from("qr_codes")
      .select("scan_count")
      .eq("user_id", code.user_id);
    const total = ((all ?? []) as Array<{ scan_count: number | string }>).reduce(
      (sum, row) => sum + Number(row.scan_count),
      0,
    );
    // Accounts that already had scans before this feature shipped never get a
    // "first scan" email.
    if (total !== 1) return;

    const { data: profile } = await deps.admin
      .from("profiles")
      .select("email")
      .eq("id", code.user_id)
      .maybeSingle();
    if (!profile?.email) return;

    await deliver(
      deps,
      code.user_id,
      "first_scan",
      code.id,
      profile.email,
      firstScanEmail({
        appUrl: deps.appUrl,
        codeId: code.id,
        codeName: code.name,
        shortUrl: getShortUrl(code.slug).replace(/^https?:\/\//, ""),
      }),
    );
  } catch (error) {
    log("error", "first_scan_email_threw", { error: String(error) });
  }
}
