import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PRICING } from "@/lib/plans";
import { parseProInterval, parseProOffer } from "@/lib/checkout-intent";
import {
  isLaunchOfferValue,
  launchOfferActive,
  LAUNCH_FIRST_YEAR_USD,
  LAUNCH_OFFER,
} from "@/lib/launch-offer";
import { Card } from "@/components/ui";
import { AutoCheckoutForm } from "./AutoCheckoutForm";

export const metadata: Metadata = {
  title: "Continue to checkout",
  robots: { index: false },
};

/**
 * Landing spot after signup or login when the visitor picked Pro on /pricing.
 * Posts to the existing /api/stripe/checkout route, so the checkout logic
 * itself is unchanged.
 */
export default async function UpgradePage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; offer?: string }>;
}) {
  const params = await searchParams;
  const plan = parseProInterval(params.plan);
  if (!plan) redirect("/account");

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    // Keep the launch offer through login and signup, for yearly only.
    const keep = parseProOffer(plan, params.offer);
    redirect(`/login?plan=${plan}${keep ? `&offer=${keep}` : ""}`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan")
    .eq("id", user.id)
    .single();
  if (profile?.plan === "pro") redirect("/account");

  const offer =
    plan === "yearly" &&
    isLaunchOfferValue(params.offer) &&
    launchOfferActive();

  return (
    <div className="mx-auto max-w-md">
      <Card className="p-6">
        <h1 className="engraved text-2xl font-semibold">
          Taking you to checkout
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Pro {plan},{" "}
          {offer
            ? `$${LAUNCH_FIRST_YEAR_USD} USD for your first year with the launch offer (normally ${PRICING.yearly.label}, and the offer ends ${LAUNCH_OFFER.endsLabel}), then ${PRICING.yearly.label}.`
            : `${PRICING[plan].label}.`}{" "}
          It renews every {plan === "yearly" ? "year" : "month"} until you
          cancel, and you can cancel any time from your Account page. Payment is
          handled by Stripe, which shows the exact amount before you pay. If you
          cancel, your codes and short links keep working.
        </p>
        <AutoCheckoutForm interval={plan} offer={offer} />
        <p className="mt-4 text-xs text-ink-faint">
          Changed your mind?{" "}
          <Link href="/dashboard" className="underline">
            Go to your dashboard
          </Link>{" "}
          and stay on Free.
        </p>
      </Card>
    </div>
  );
}
