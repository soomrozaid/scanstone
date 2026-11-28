"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { claimAgentCodes, isValidClaimToken } from "@/lib/mcp/agent-codes";
import { log } from "@/lib/log";

/** Move codes an assistant made without an account onto the signed-in account. */
export async function claimCodes(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!isValidClaimToken(token)) redirect("/dashboard");

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/claim/${token}`)}`);

  const { claimed } = await claimAgentCodes(createSupabaseAdminClient(), {
    userId: user.id,
    claimToken: token,
  });
  log("info", "agent_codes_claimed", { user: user.id, claimed });
  revalidatePath("/dashboard");
  redirect(`/dashboard?claimed=${claimed}`);
}
