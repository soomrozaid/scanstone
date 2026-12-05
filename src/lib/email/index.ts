import "server-only";
import { after } from "next/server";
import { envServer } from "@/config/env.server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { productEmailEnabled, sendProductEmail } from "@/lib/email/send";
import {
  notifyFirstScan,
  notifyPlanLimit,
  type LifecycleDeps,
} from "@/lib/email/lifecycle";
import { log } from "@/lib/log";
import { launchOfferActive, launchOfferPath } from "@/lib/launch-offer";
import { PROMO_OPTOUT_KEY, unsubscribeUrl } from "@/lib/email/unsubscribe";

function deps(): LifecycleDeps {
  const admin = createSupabaseAdminClient();
  const appUrl = envServer.APP_URL.replace(/\/+$/, "");
  return {
    admin,
    appUrl,
    enabled: productEmailEnabled,
    send: sendProductEmail,
    promo: {
      active: () => launchOfferActive(),
      optedOut: async (userId) => {
        const { data, error } = await admin.auth.admin.getUserById(userId);
        if (error || !data?.user) throw error ?? new Error("user not found");
        return data.user.user_metadata?.[PROMO_OPTOUT_KEY] === true;
      },
      offerUrl: `${appUrl}${launchOfferPath()}`,
      unsubscribeUrl: (userId) => unsubscribeUrl(appUrl, userId),
    },
  };
}

/** Run work after the response; outside a request scope, just fire it. */
function later(work: () => Promise<void>) {
  try {
    after(work);
  } catch {
    void work();
  }
}

/** Fire-and-forget: check the account's code count and send a plan-limit email. */
export function queuePlanLimitCheck(userId: string) {
  try {
    if (!productEmailEnabled()) return;
    later(() => notifyPlanLimit(deps(), userId));
  } catch (error) {
    log("error", "plan_limit_queue_failed", { error: String(error) });
  }
}

/** Fire-and-forget: send the first-scan alert if this was the owner's first scan. */
export function queueFirstScanCheck(codeId: string) {
  try {
    if (!productEmailEnabled()) return;
    later(() => notifyFirstScan(deps(), codeId));
  } catch (error) {
    log("error", "first_scan_queue_failed", { error: String(error) });
  }
}

/**
 * For callers already inside after() (the redirect route): await the check
 * directly instead of nesting another after().
 */
export async function runFirstScanCheck(codeId: string): Promise<void> {
  if (!productEmailEnabled()) return;
  await notifyFirstScan(deps(), codeId);
}
