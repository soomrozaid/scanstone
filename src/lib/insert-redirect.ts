import { generateSlug } from "@/lib/slug";

export type InsertRedirectResult =
  | { ok: true; id: string }
  | { ok: false; reason: "taken" | "failed"; dbCode?: string };

interface InsertBuilder {
  insert(row: Record<string, unknown>): {
    select(cols: string): {
      single(): PromiseLike<{
        data: { id: string } | null;
        error: { code?: string } | null;
      }>;
    };
  };
}

/** The slice of the Supabase client this needs, so tests can fake it. */
export interface RedirectDb {
  from(table: "qr_codes"): InsertBuilder;
}

/**
 * Inserts a redirect row. With a custom slug it tries exactly once: a unique
 * violation (23505) means somebody already has that ending and is reported as
 * "taken". Without one it keeps the old behaviour: a random slug, retried up
 * to three times on collision.
 */
export async function insertRedirect(
  db: RedirectDb,
  fields: Record<string, unknown>,
  customSlug: string | null,
  random: () => string = generateSlug,
): Promise<InsertRedirectResult> {
  const attempts = customSlug ? 1 : 3;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const slug = customSlug ?? random();
    const { data, error } = await db
      .from("qr_codes")
      .insert({ ...fields, slug })
      .select("id")
      .single();
    if (data) return { ok: true, id: data.id };
    if (error && error.code !== "23505") {
      return { ok: false, reason: "failed", dbCode: error.code };
    }
    if (customSlug) return { ok: false, reason: "taken" };
  }
  return { ok: false, reason: "failed" };
}
