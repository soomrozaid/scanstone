import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";
import { envServer } from "@/config/env.server";
import { log } from "@/lib/log";
import {
  isLaunchOfferValue,
  launchOfferActive,
  LAUNCH_OFFER,
} from "@/lib/launch-offer";

/** Creates a Stripe Checkout session for the Pro subscription. */
export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData();
  const interval = form.get("interval") === "yearly" ? "yearly" : "monthly";
  const priceId =
    interval === "yearly"
      ? envServer.STRIPE_YEARLY_PRICE_ID
      : envServer.STRIPE_MONTHLY_PRICE_ID;

  // The launch offer applies only to Pro yearly, only through the offer link,
  // and only while it runs. Stripe does not allow a coupon together with
  // allow_promotion_codes, so a visitor with the offer gets the coupon and
  // everyone else keeps the promotion-code box.
  const offer =
    interval === "yearly" &&
    isLaunchOfferValue(form.get(LAUNCH_OFFER.param)) &&
    launchOfferActive();

  try {
    // Reuse the Stripe customer if one exists.
    const admin = createSupabaseAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("stripe_customer_id, plan")
      .eq("id", user.id)
      .single();

    if (profile?.plan === "pro") {
      return NextResponse.redirect(`${envServer.APP_URL}/account`, 303);
    }

    let customerId = profile?.stripe_customer_id ?? undefined;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? undefined,
        metadata: { supabase_user_id: user.id },
      });
      customerId = customer.id;
      await admin
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", user.id);
    }

    const base = {
      mode: "subscription" as const,
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${envServer.APP_URL}/account?upgraded=1`,
      cancel_url: `${envServer.APP_URL}/account`,
      metadata: { supabase_user_id: user.id },
      subscription_data: { metadata: { supabase_user_id: user.id } },
    };

    let session;
    if (offer) {
      try {
        session = await stripe.checkout.sessions.create({
          ...base,
          discounts: [{ coupon: LAUNCH_OFFER.couponId }],
        });
      } catch (e) {
        // A missing or expired coupon must never block a paying customer.
        log("error", "launch_offer_coupon_failed", { error: String(e) });
      }
    }
    session ??= await stripe.checkout.sessions.create({
      ...base,
      allow_promotion_codes: true,
    });

    if (!session.url) throw new Error("Checkout session has no URL");
    return NextResponse.redirect(session.url, 303);
  } catch (e) {
    log("error", "checkout_create_failed", { error: String(e) });
    return NextResponse.redirect(
      `${envServer.APP_URL}/account?billing_error=1`,
      303,
    );
  }
}
