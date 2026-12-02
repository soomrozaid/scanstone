import type { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { lookupWithRetry } from "@/lib/redirect-lookup";

export interface VerifiedCustomDomain {
  id: string;
  user_id: string;
  hostname: string;
}

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

/** "error" means the lookup itself failed (after one retry), not "no row". */
export type LookupOutcome<T> = T | null | "error";

const LOOKUP_TIMEOUT_MS = 3000;

/**
 * Service-role lookup of a verified custom hostname. Returns null for
 * pending, failed, or unknown hosts, and "error" if the database could not
 * answer, so callers can show a try-again page instead of a 404.
 * Never consults a client-supplied id.
 */
export async function findVerifiedCustomDomain(
  admin: AdminClient,
  hostname: string,
): Promise<LookupOutcome<VerifiedCustomDomain>> {
  const result = await lookupWithRetry<VerifiedCustomDomain>(
    async () =>
      await admin
        .from("custom_domains")
        .select("id, user_id, hostname")
        .eq("hostname", hostname)
        .eq("status", "verified")
        .abortSignal(AbortSignal.timeout(LOOKUP_TIMEOUT_MS))
        .maybeSingle()
        .retry(false),
  );
  if (result.kind === "found") return result.row;
  if (result.kind === "missing") return null;
  return "error";
}

export interface OwnedCodeRow {
  id: string;
  destination_url: string;
  /** Null for unclaimed guest links. */
  user_id: string | null;
  disabled_at: string | null;
}

/**
 * Slug lookup with one retry and a per-attempt timeout. If this deploy lands
 * before the disabled_at column exists, fall back to the legacy select so
 * existing redirects keep working.
 */
async function lookupSlug(
  admin: AdminClient,
  slug: string,
  ownerId: string | null,
): Promise<LookupOutcome<OwnedCodeRow>> {
  const scoped = (columns: string) => {
    let q = admin.from("qr_codes").select(columns).eq("slug", slug);
    if (ownerId) q = q.eq("user_id", ownerId);
    return q
      .abortSignal(AbortSignal.timeout(LOOKUP_TIMEOUT_MS))
      .maybeSingle()
      .retry(false);
  };

  const full = await lookupWithRetry<OwnedCodeRow>(
    async () =>
      (await scoped("id, destination_url, user_id, disabled_at")) as unknown as {
        data: OwnedCodeRow | null;
        error: { message: string } | null;
      },
  );
  if (full.kind === "found") return full.row;
  if (full.kind === "missing") return null;

  const legacy = await lookupWithRetry<Omit<OwnedCodeRow, "disabled_at">>(
    async () =>
      (await scoped("id, destination_url, user_id")) as unknown as {
        data: Omit<OwnedCodeRow, "disabled_at"> | null;
        error: { message: string } | null;
      },
  );
  if (legacy.kind === "found") return { ...legacy.row, disabled_at: null };
  if (legacy.kind === "missing") return null;
  return "error";
}

/** Global slug lookup used by scst.one and the app domain (guest links included). */
export function findCodeBySlug(
  admin: AdminClient,
  slug: string,
): Promise<LookupOutcome<OwnedCodeRow>> {
  return lookupSlug(admin, slug, null);
}

/** Owner-scoped slug lookup used by verified custom hosts. */
export function findCodeBySlugForOwner(
  admin: AdminClient,
  slug: string,
  userId: string,
): Promise<LookupOutcome<OwnedCodeRow>> {
  return lookupSlug(admin, slug, userId);
}
