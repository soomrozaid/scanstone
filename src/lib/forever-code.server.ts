import "server-only";
import { envServer } from "@/config/env.server";
import { log } from "@/lib/log";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  isForeverCodeEnabled,
  normalizeForeverPriceId,
  type ForeverEventName,
  type ForeverVariant,
} from "@/lib/forever-code";

/**
 * The Forever code price id, or null when selling is off. Never throws: if the
 * environment cannot be read, the offer stays off.
 */
export function getForeverPriceId(): string | null {
  try {
    return normalizeForeverPriceId(envServer.STRIPE_FOREVER_CODE_PRICE_ID);
  } catch {
    return null;
  }
}

export function foreverCodeEnabled(): boolean {
  return isForeverCodeEnabled(getForeverPriceId());
}

/** Minimal insert-capable client so tests can pass a fake. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EventAdmin = { from: (table: string) => any };

/** Records a test event. Never throws: metrics must not break a page or a payment. */
export async function recordProductEvent(
  admin: EventAdmin | null,
  event: {
    userId: string | null;
    name: ForeverEventName;
    variant?: ForeverVariant | null;
    path?: string | null;
  },
): Promise<void> {
  try {
    const client = admin ?? createSupabaseAdminClient();
    const { error } = await client.from("product_events").insert({
      user_id: event.userId,
      name: event.name,
      variant: event.variant ?? null,
      path: event.path ? event.path.slice(0, 200) : null,
    });
    if (error) log("warn", "product_event_failed", { name: event.name, error: error.message });
  } catch (e) {
    log("warn", "product_event_failed", { name: event.name, error: String(e) });
  }
}
