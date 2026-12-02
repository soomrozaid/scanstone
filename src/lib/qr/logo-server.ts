import type { SupabaseClient } from "@supabase/supabase-js";
import { LOGO_BUCKET, validateLogoPng, type LogoSetting } from "./logo";

export function bytesToDataUri(bytes: Uint8Array): string {
  return `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
}

/**
 * Read a saved logo through the owner's own session (the bucket is private
 * and its RLS only lets the owner read) and return it as a PNG data URI for
 * the renderers. Anything that fails the PNG check is treated as no logo, so
 * a code with a missing or damaged file still renders and still scans.
 */
export async function loadLogoHref(
  supabase: SupabaseClient,
  logo: LogoSetting | undefined,
): Promise<string | null> {
  if (!logo) return null;
  try {
    const { data, error } = await supabase.storage.from(LOGO_BUCKET).download(logo.path);
    if (error || !data) return null;
    const bytes = new Uint8Array(await data.arrayBuffer());
    return validateLogoPng(bytes).ok ? bytesToDataUri(bytes) : null;
  } catch {
    return null;
  }
}

/** Best-effort delete; a leftover file is harmless and goes with the account. */
export async function removeLogoObject(
  supabase: SupabaseClient,
  path: string | undefined,
): Promise<void> {
  if (!path) return;
  try {
    await supabase.storage.from(LOGO_BUCKET).remove([path]);
  } catch {
    // ignore
  }
}
