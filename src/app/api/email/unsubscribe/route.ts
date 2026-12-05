import { envServer } from "@/config/env.server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import {
  PROMO_OPTOUT_KEY,
  verifyUnsubscribeToken,
} from "@/lib/email/unsubscribe";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(title: string, body: string, status = 200, form = ""): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head><body style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:480px;margin:48px auto;padding:0 16px;line-height:1.5;color:#1a1a1a"><h1 style="font-size:20px">${title}</h1><p>${body}</p>${form}<p style="font-size:14px;color:#555">Scanstone, Collider, 15 Innovation Blvd #230, Saskatoon, SK, Canada. <a href="mailto:hello@scanstone.ca">hello@scanstone.ca</a></p></body></html>`;
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

function parse(request: Request): { userId: string; token: string } | null {
  const url = new URL(request.url);
  const userId = url.searchParams.get("u") ?? "";
  const token = url.searchParams.get("t") ?? "";
  if (!UUID.test(userId) || token.length === 0 || token.length > 128) return null;
  if (!verifyUnsubscribeToken(userId, token, envServer.SUPABASE_SECRET_KEY)) return null;
  return { userId, token };
}

/** GET only shows a confirm button, so mail scanners that open links change nothing. */
export async function GET(request: Request) {
  const ok = parse(request);
  if (!ok) return page("This link is not valid", "Reply to the email you received and we will stop the offers for you.", 400);
  const url = new URL(request.url);
  const action = `${url.pathname}${url.search}`.replace(/&/g, "&amp;");
  return page(
    "Stop offers from Scanstone?",
    "You will no longer see upgrade offers in Scanstone emails. Alerts about your codes (like a first scan) are not offers and will still arrive.",
    200,
    `<form method="POST" action="${action}"><button type="submit" style="font-size:16px;padding:10px 18px;cursor:pointer">Yes, stop the offers</button></form>`,
  );
}

/** POST also serves one-click unsubscribe from mail apps (RFC 8058). */
export async function POST(request: Request) {
  const ok = parse(request);
  if (!ok) return page("This link is not valid", "Reply to the email you received and we will stop the offers for you.", 400);
  try {
    const admin = createSupabaseAdminClient();
    const { data, error: readError } = await admin.auth.admin.getUserById(ok.userId);
    if (readError || !data?.user) throw readError ?? new Error("user not found");
    const { error } = await admin.auth.admin.updateUserById(ok.userId, {
      user_metadata: { ...(data.user.user_metadata ?? {}), [PROMO_OPTOUT_KEY]: true },
    });
    if (error) throw error;
    log("info", "promo_unsubscribed", { user: ok.userId });
    return page("You are unsubscribed from offers", "We will not put upgrade offers in your Scanstone emails. Your codes and links are not affected.");
  } catch (error) {
    log("error", "promo_unsubscribe_failed", { error: String(error) });
    return page("Something went wrong", "Please reply to the email you received and we will stop the offers for you.", 500);
  }
}
