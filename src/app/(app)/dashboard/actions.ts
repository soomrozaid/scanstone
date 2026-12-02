"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { limitsFor, PLANS } from "@/lib/plans";
import { getShortUrl } from "@/lib/short-url";
import { validateCustomSlug } from "@/lib/slug";
import { insertRedirect, type RedirectDb } from "@/lib/insert-redirect";
import {
  validateDestinationUrl,
  codeNameSchema,
  designSchema,
  designFromForm,
} from "@/lib/validate";
import { brandingAllowed, BRANDING_PRO_ERROR } from "@/lib/qr/branding";
import { log } from "@/lib/log";
import { ANON_ID_COOKIE } from "@/lib/anon-id";
import { tryRecordDynamicGeneration } from "@/lib/generation-events";

export type CodeActionState = { error?: string; ok?: boolean } | null;

async function requireUserAndPlan() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("plan")
    .eq("id", user.id)
    .single();
  return {
    supabase,
    user,
    limits: limitsFor(profile?.plan),
    pro: profile?.plan === "pro",
  };
}

export async function createCode(
  _prev: CodeActionState,
  formData: FormData,
): Promise<CodeActionState> {
  return createRedirect(formData, "code");
}

export async function createShortUrl(
  _prev: CodeActionState,
  formData: FormData,
): Promise<CodeActionState> {
  return createRedirect(formData, "link");
}

async function createRedirect(
  formData: FormData,
  kind: "code" | "link",
): Promise<CodeActionState> {
  const { supabase, user, limits, pro } = await requireUserAndPlan();

  const dest = validateDestinationUrl(
    String(formData.get("destination_url") ?? ""),
  );
  if (!dest.ok) return { error: dest.error };

  const customSlug = validateCustomSlug(formData.get("slug"));
  if (!customSlug.ok) return { error: customSlug.error };

  const suppliedName = String(formData.get("name") ?? "").trim();
  const name = codeNameSchema.safeParse(
    kind === "link" && !suppliedName
      ? new URL(dest.url).hostname.slice(0, 80)
      : suppliedName,
  );
  if (!name.success) return { error: name.error.issues[0]?.message };

  let design;
  try {
    design = kind === "link" ? designSchema.parse({}) : designFromForm(formData);
  } catch {
    return { error: "Invalid design settings." };
  }
  if (!brandingAllowed({ pro, next: design })) {
    return { error: BRANDING_PRO_ERROR };
  }

  // Entitlement: active code count (server-side; RLS scopes the count to the user).
  const { count, error: countError } = await supabase
    .from("qr_codes")
    .select("id", { count: "exact", head: true });
  if (countError || count === null) {
    return { error: "Couldn't check your account limit. Try again." };
  }
  if ((count ?? 0) >= limits.maxCodes) {
    return {
      error:
        limits.maxCodes === PLANS.pro.maxCodes
          ? "You've reached the limit of 500 codes and short URLs. Contact us if you need more."
          : `You've used all ${limits.maxCodes} free codes and short URLs. Upgrade to Pro for up to 500. Your existing links keep working either way.`,
    };
  }

  // Insert. A custom ending is tried once; a random one retries on collision.
  const inserted = await insertRedirect(
    supabase as unknown as RedirectDb,
    {
      user_id: user.id,
      name: name.data,
      destination_url: dest.url,
      design,
    },
    customSlug.slug,
  );
  if (!inserted.ok) {
    if (inserted.reason === "taken") {
      return {
        error: `${getShortUrl(customSlug.slug ?? "").replace(/^https?:\/\//, "")} is already taken. Try another ending, or leave it blank for a random one.`,
      };
    }
    if (inserted.dbCode) {
      log("error", "code_create_failed", { code: inserted.dbCode });
    }
    return {
      error: `Couldn't create the ${kind === "link" ? "short URL" : "code"}. Try again.`,
    };
  }
  const codeId = inserted.id;

  const headerList = await headers();
  const jar = await cookies();
  const forwarded = headerList.get("x-forwarded-for");
  const ip = (forwarded ?? "unknown").split(",")[0]?.trim() || "unknown";
  tryRecordDynamicGeneration({
    anonId: jar.get(ANON_ID_COOKIE)?.value,
    pagePath: headerList.get("referer") ?? (kind === "link" ? "/dashboard/shorten" : "/dashboard/new"),
    codeId,
    userId: user.id,
    headers: headerList,
    ip,
  });

  log("info", "code_created", { user: user.id });
  revalidatePath("/dashboard");
  redirect(
    `/dashboard/codes/${codeId}?created=${kind === "link" ? "link" : "1"}`,
  );
}

export async function updateCode(
  _prev: CodeActionState,
  formData: FormData,
): Promise<CodeActionState> {
  const { supabase, limits, pro } = await requireUserAndPlan();

  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: "Unknown code." };

  const { count, error: countError } = await supabase
    .from("qr_codes")
    .select("id", { count: "exact", head: true });
  if (countError || count === null) {
    return { error: "Couldn't check your account limit. Try again." };
  }
  if (count > limits.maxCodes) {
    return {
      error:
        limits.maxCodes === PLANS.pro.maxCodes
          ? "You're over the plan's 500 codes. Delete one to change a destination. Your links keep working."
          : `You're over the free plan's ${limits.maxCodes} codes. Delete one or upgrade to Pro to change a destination. Your links keep working.`,
    };
  }

  const name = codeNameSchema.safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0]?.message };

  const dest = validateDestinationUrl(
    String(formData.get("destination_url") ?? ""),
  );
  if (!dest.ok) return { error: dest.error };

  const { data: existing } = await supabase
    .from("qr_codes")
    .select("design")
    .eq("id", id)
    .single();
  if (!existing) return { error: "Unknown code." };

  let design;
  try {
    design = designFromForm(formData);
  } catch {
    return { error: "Invalid design settings." };
  }
  const previous = designSchema.parse(existing.design ?? {});
  if (!brandingAllowed({ pro, next: design, previous })) {
    return { error: BRANDING_PRO_ERROR };
  }

  // RLS restricts the update to rows owned by the current user.
  const { error, data } = await supabase
    .from("qr_codes")
    .update({ name: name.data, destination_url: dest.url, design })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { error: "Couldn't save changes." };

  revalidatePath(`/dashboard/codes/${id}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteCode(formData: FormData): Promise<void> {
  const { supabase } = await requireUserAndPlan();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  await supabase.from("qr_codes").delete().eq("id", id);
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
