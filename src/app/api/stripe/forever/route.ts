import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";
import { envServer } from "@/config/env.server";
import { log } from "@/lib/log";
import { FOREVER_CODE } from "@/lib/plans";
import {
  FOREVER_CHECKOUT_MESSAGE,
  FOREVER_PRODUCT,
  foreverReturnPath,
  foreverSlotsRemaining,
  parseForeverReturn,
} from "@/lib/forever-code";
import { getForeverPriceId, recordProductEvent } from "@/lib/forever-code.server";

export const dynamic = "force-dynamic";

/**
 * Starts a one-time Stripe Checkout (mode "payment") for one Forever code slot.
 * Off unless STRIPE_FOREVER_CODE_PRICE_ID is set. The slot is granted by the
 * webhook, never by this route or the success page.
 */
export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData();
  const returnPath = foreverReturnPath(parseForeverReturn(form.get("from")));
  const base = envServer.APP_URL;

  const priceId = getForeverPriceId();
  if (!priceId) {
    // Selling is switched off. Go back to the normal screen.
    return NextResponse.redirect(`${base}${returnPath}`, 303);
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("stripe_customer_id, plan, extra_code_slots")
      .eq("id", user.id)
      .single();

    // If the Forever code migration is not applied yet, extra_code_slots does
    // not exist and nothing could fulfil a purchase. Never take money then.
    if (profileError || !profile) {
      log("warn", "forever_db_not_ready", { error: profileError?.message ?? "no profile" });
      return NextResponse.redirect(`${base}${returnPath}`, 303);
    }

    // Pro accounts have 500 codes. Accounts at the 3-slot cap are sent to Pro instead.
    if (profile?.plan === "pro") {
      return NextResponse.redirect(`${base}/account`, 303);
    }
    if (foreverSlotsRemaining(profile?.extra_code_slots) <= 0) {
      return NextResponse.redirect(`${base}${returnPath}`, 303);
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

    const metadata = { supabase_user_id: user.id, product: FOREVER_PRODUCT };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      custom_text: { submit: { message: FOREVER_CHECKOUT_MESSAGE } },
      success_url: `${base}${returnPath}?unlocked=1`,
      cancel_url: `${base}${returnPath}`,
      metadata,
      payment_intent_data: {
        metadata,
        description: `Scanstone Forever code, one-time ${FOREVER_CODE.label}`,
        // Card statements read "<account prefix>* SCANSTONE", not the old account name.
        statement_descriptor_suffix: "SCANSTONE",
      },
    });
    if (!session.url) throw new Error("Checkout session has no URL");

    await recordProductEvent(admin, {
      userId: user.id,
      name: "forever_checkout_click",
      path: returnPath,
    });
    return NextResponse.redirect(session.url, 303);
  } catch (e) {
    log("error", "forever_checkout_create_failed", { error: String(e) });
    return NextResponse.redirect(
      `${base}/account?billing_error=1`,
      303,
    );
  }
}
