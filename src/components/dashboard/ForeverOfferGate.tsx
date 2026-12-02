import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchPlanAndSlots } from "@/lib/profile-limits";
import { limitsFor } from "@/lib/plans";
import { foreverOffer, type ForeverReturn } from "@/lib/forever-code";
import { foreverCodeEnabled } from "@/lib/forever-code.server";
import {
  ForeverOffer,
  ForeverPending,
  ForeverReady,
} from "@/components/dashboard/ForeverOffer";

/**
 * Wraps a create form. A signed-in Free user at their cap sees the Forever code
 * screen instead of the form. Everyone else (Pro, under the cap, or selling
 * switched off) gets the form exactly as before.
 */
export async function ForeverOfferGate({
  from,
  unlocked,
  children,
}: {
  from: Extract<ForeverReturn, { kind: "new" | "shorten" }>;
  unlocked?: boolean;
  children: React.ReactNode;
}) {
  const enabled = foreverCodeEnabled();
  if (!enabled && !unlocked) return <>{children}</>;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [profile, { count }] = await Promise.all([
    fetchPlanAndSlots(supabase, user.id),
    supabase.from("qr_codes").select("id", { count: "exact", head: true }),
  ]);
  const used = count ?? 0;
  const offer = foreverOffer({
    plan: profile.plan,
    extraSlots: profile.extra_code_slots,
    used,
    action: "create",
    enabled,
  });

  if (offer.show) {
    if (unlocked) return <ForeverPending />;
    return (
      <ForeverOffer
        variant={offer.variant}
        used={offer.used}
        extraSlots={offer.extraSlots}
        over={offer.over}
        from={from}
      />
    );
  }

  const limits = limitsFor(profile.plan, profile.extra_code_slots);
  const showReady =
    unlocked && profile.plan !== "pro" && profile.extra_code_slots > 0 && used < limits.maxCodes;
  return (
    <>
      {showReady ? <ForeverReady /> : null}
      {children}
    </>
  );
}
