import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForeverOfferGate } from "@/components/dashboard/ForeverOfferGate";
import { CodeForm } from "@/components/dashboard/CodeForm";
import { validateDestinationUrl } from "@/lib/validate";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "New dynamic code",
  robots: { index: false },
};

function prefillUrl(raw?: string) {
  if (!raw) return "";
  const dest = validateDestinationUrl(raw);
  return dest.ok ? dest.url : "";
}

export default async function NewCodePage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string; unlocked?: string }>;
}) {
  const { url, unlocked } = await searchParams;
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

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="engraved text-3xl font-semibold">New dynamic code</h1>
      <p className="mt-1 text-sm text-ink-soft">
        The printed code never changes. The destination is yours to edit,
        forever.
      </p>
      <div className="mt-8">
        <ForeverOfferGate from={{ kind: "new" }} unlocked={unlocked === "1"}>
          <CodeForm
            mode="create"
            isPro={profile?.plan === "pro"}
            initialDestination={prefillUrl(url)}
          />
        </ForeverOfferGate>
      </div>
    </div>
  );
}
