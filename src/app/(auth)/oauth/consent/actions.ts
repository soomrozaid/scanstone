"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { log } from "@/lib/log";

const ID = /^[A-Za-z0-9_-]{8,200}$/;

/** Approve or deny an MCP client's OAuth request, then send the browser back to the client. */
export async function decideAuthorization(formData: FormData) {
  const authorizationId = String(formData.get("authorization_id") ?? "");
  const decision = formData.get("decision") === "approve" ? "approve" : "deny";
  if (!ID.test(authorizationId)) redirect("/oauth/consent?error=invalid");

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/oauth/consent?authorization_id=${authorizationId}`)}`);
  }

  const result =
    decision === "approve"
      ? await supabase.auth.oauth.approveAuthorization(authorizationId)
      : await supabase.auth.oauth.denyAuthorization(authorizationId);
  if (result.error || !result.data?.redirect_url) {
    log("warn", "oauth_decision_failed", { decision, error: result.error?.message });
    redirect(`/oauth/consent?authorization_id=${authorizationId}&error=decision`);
  }
  log("info", "oauth_decision", { decision, user: user.id });
  redirect(result.data.redirect_url);
}
