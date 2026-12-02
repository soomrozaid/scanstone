import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { ForeverOfferGate } from "@/components/dashboard/ForeverOfferGate";
import { ShortUrlForm } from "@/components/dashboard/ShortUrlForm";
import { validateDestinationUrl } from "@/lib/validate";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "New short URL",
  robots: { index: false },
};

function prefillUrl(raw?: string) {
  if (!raw) return "";
  const dest = validateDestinationUrl(raw);
  return dest.ok ? dest.url : "";
}

export default async function NewShortUrlPage({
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
    <div className="mx-auto max-w-xl">
      <Link href="/dashboard" className="text-sm text-ink-faint hover:text-ink">
        ← Codes &amp; links
      </Link>
      <h1 className="engraved mt-5 text-3xl font-semibold">New short URL</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        Turn a long link into a short URL you can share anywhere. Track clicks
        and edit the destination while keeping the same link.
      </p>
      <div className="mt-6">
        <ForeverOfferGate from={{ kind: "shorten" }} unlocked={unlocked === "1"}>
          <Card className="p-6">
            <ShortUrlForm
              initialUrl={prefillUrl(url)}
              isPro={profile?.plan === "pro"}
            />
          </Card>
        </ForeverOfferGate>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-ink-faint">
        Short URLs and dynamic QR codes share your plan’s limit. Every short URL
        includes a QR code, and redirects keep working on any plan.
      </p>
    </div>
  );
}
