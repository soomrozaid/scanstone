"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { limitsFor, PLANS } from "@/lib/plans";
import { getShortUrl } from "@/lib/short-url";
import { customSlugAllowed, CUSTOM_SLUG_PRO_ERROR, validateCustomSlug } from "@/lib/slug";
import { insertRedirect, type RedirectDb } from "@/lib/insert-redirect";
import {
  validateDestinationUrl,
  codeNameSchema,
  designSchema,
  designFromForm,
} from "@/lib/validate";
import { brandingAllowed, BRANDING_PRO_ERROR } from "@/lib/qr/branding";
import { LOGO_BUCKET, logoOwnedBy, validateLogoPng } from "@/lib/qr/logo";
import { removeLogoObject } from "@/lib/qr/logo-server";
import { fetchPlanAndSlots } from "@/lib/profile-limits";
import { foreverOffer } from "@/lib/forever-code";
import { foreverCodeEnabled } from "@/lib/forever-code.server";
import { log } from "@/lib/log";
import { ANON_ID_COOKIE } from "@/lib/anon-id";
import { tryRecordDynamicGeneration } from "@/lib/generation-events";
import { queuePlanLimitCheck } from "@/lib/email";

export type CodeActionState = {
  error?: string;
  ok?: boolean;
  /** Where to send someone who hit their limit: the Forever code screen or the Pro page. */
  limitHref?: string;
} | null;

async function requireUserAndPlan() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const profile = await fetchPlanAndSlots(supabase, user.id);
  return {
    supabase,
    user,
    plan: profile.plan,
    extraSlots: profile.extra_code_slots,
    limits: limitsFor(profile.plan, profile.extra_code_slots),
    pro: profile.plan === "pro",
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
  const { supabase, user, limits, pro, plan, extraSlots } =
    await requireUserAndPlan();

  const dest = validateDestinationUrl(
    String(formData.get("destination_url") ?? ""),
  );
  if (!dest.ok) return { error: dest.error };

  const customSlug = validateCustomSlug(formData.get("slug"));
  if (!customSlug.ok) return { error: customSlug.error };
  if (!customSlugAllowed(limits.customSlugs, customSlug.slug)) {
    return { error: CUSTOM_SLUG_PRO_ERROR };
  }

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
  if (!logoOwnedBy(design.logo, user.id)) return { error: "Invalid design settings." };

  // Entitlement: active code count (server-side; RLS scopes the count to the user).
  const { count, error: countError } = await supabase
    .from("qr_codes")
    .select("id", { count: "exact", head: true });
  if (countError || count === null) {
    return { error: "Couldn't check your account limit. Try again." };
  }
  if ((count ?? 0) >= limits.maxCodes) {
    const offer = foreverOffer({
      plan,
      extraSlots,
      used: count ?? 0,
      action: "create",
      enabled: foreverCodeEnabled(),
    });
    return {
      error:
        limits.maxCodes === PLANS.pro.maxCodes
          ? "You've reached the limit of 500 codes and short URLs. Contact us if you need more."
          : extraSlots > 0
            ? `You've used all ${limits.maxCodes} codes and short URLs on your account. Upgrade to Pro for up to 500. Your existing links keep working either way.`
            : `You've used all ${limits.maxCodes} free codes and short URLs. Upgrade to Pro for up to 500. Your existing links keep working either way.`,
      limitHref: offer.show && offer.canBuy ? "/dashboard/new" : "/account#upgrade",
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
    await removeLogoObject(supabase, design.logo?.path);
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
  queuePlanLimitCheck(user.id);
  revalidatePath("/dashboard");
  redirect(
    `/dashboard/codes/${codeId}?created=${kind === "link" ? "link" : "1"}`,
  );
}

export async function updateCode(
  _prev: CodeActionState,
  formData: FormData,
): Promise<CodeActionState> {
  const { supabase, user, limits, pro, plan, extraSlots } = await requireUserAndPlan();

  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: "Unknown code." };

  const { count, error: countError } = await supabase
    .from("qr_codes")
    .select("id", { count: "exact", head: true });
  if (countError || count === null) {
    return { error: "Couldn't check your account limit. Try again." };
  }
  if (count > limits.maxCodes) {
    const offer = foreverOffer({
      plan,
      extraSlots,
      used: count,
      action: "edit",
      enabled: foreverCodeEnabled(),
    });
    return {
      error:
        limits.maxCodes === PLANS.pro.maxCodes
          ? "You're over the plan's 500 codes. Delete one to change a destination. Your links keep working."
          : offer.show && offer.canBuy
            ? `You're over the free plan's ${limits.maxCodes} codes. Delete one, add a Forever code, or upgrade to Pro to change a destination. Your links keep working.`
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
  if (!logoOwnedBy(design.logo, user.id)) return { error: "Invalid design settings." };

  // RLS restricts the update to rows owned by the current user.
  const { error, data } = await supabase
    .from("qr_codes")
    .update({ name: name.data, destination_url: dest.url, design })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { error: "Couldn't save changes." };

  // The old logo file is no longer referenced once the design points elsewhere.
  if (previous.logo && previous.logo.path !== design.logo?.path) {
    await removeLogoObject(supabase, previous.logo.path);
  }

  revalidatePath(`/dashboard/codes/${id}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteCode(formData: FormData): Promise<void> {
  const { supabase } = await requireUserAndPlan();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const { data: existing } = await supabase
    .from("qr_codes")
    .select("design")
    .eq("id", id)
    .single();
  const { error } = await supabase.from("qr_codes").delete().eq("id", id);
  if (!error && existing) {
    await removeLogoObject(supabase, designSchema.parse(existing.design ?? {}).logo?.path);
  }
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export type LogoUploadState = { ok: true; path: string } | { ok: false; error: string };

/**
 * Store a rasterized center logo. Pro only: the check here gives a clear
 * message, and the bucket's own RLS policy enforces the same rule. The file
 * must be a real, square PNG within the size limit regardless of what the
 * browser claimed, and it only ever lands in the caller's own folder.
 */
export async function uploadLogo(formData: FormData): Promise<LogoUploadState> {
  const { supabase, user, pro } = await requireUserAndPlan();
  if (!pro) {
    return { ok: false, error: "Center logos are part of Pro. Upgrade to add one to your code." };
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose an image first." };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateLogoPng(bytes);
  if (!check.ok) return { ok: false, error: check.error };

  const path = `${user.id}/${crypto.randomUUID()}.png`;
  const { error } = await supabase.storage
    .from(LOGO_BUCKET)
    .upload(path, bytes, { contentType: "image/png", upsert: false });
  if (error) {
    log("error", "logo_upload_failed", { user: user.id });
    return { ok: false, error: "Couldn't upload that logo. Try again." };
  }
  return { ok: true, path };
}

/** Discard an uploaded logo that was never saved to a code. Removing is never Pro-gated. */
export async function discardLogo(path: string): Promise<void> {
  const { supabase, user } = await requireUserAndPlan();
  if (typeof path !== "string" || !path.startsWith(`${user.id}/`)) return;
  const { count } = await supabase
    .from("qr_codes")
    .select("id", { count: "exact", head: true })
    .filter("design->logo->>path", "eq", path);
  if ((count ?? 0) > 0) return;
  await removeLogoObject(supabase, path);
}
