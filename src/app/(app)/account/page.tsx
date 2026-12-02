import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PRICING } from "@/lib/plans";
import { Card, Button, Badge } from "@/components/ui";
import { DeleteAccountButton } from "@/components/dashboard/DeleteAccountButton";
import {
  CustomDomainCard,
  type CustomDomainView,
} from "@/components/dashboard/CustomDomainCard";

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false },
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ upgraded?: string; billing_error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: domainRow }] = await Promise.all([
    supabase
      .from("profiles")
      .select("plan, current_period_end, stripe_customer_id")
      .eq("id", user.id)
      .single(),
    supabase
      .from("custom_domains")
      .select("id, hostname, status, dns_records, verified_at")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  const isPro = profile?.plan === "pro";
  const domain = toDomainView(domainRow);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="engraved text-3xl font-semibold">Account</h1>

      {params.upgraded ? (
        <Card className="border-verdigris/40 bg-verdigris/5 p-4">
          <p className="text-sm text-verdigris-deep">
            <strong>Welcome to Pro.</strong> Your full scan history, CSV
            export, frames, captions, corner styles and print-ready PDF
            downloads are unlocked. If this still shows Free, give it a few
            seconds and refresh. The payment confirmation is on its way.
          </p>
        </Card>
      ) : null}
      {params.billing_error ? (
        <Card className="border-danger/40 bg-danger/5 p-4">
          <p className="text-sm text-danger">
            Something went wrong talking to billing. Nothing was charged. Try
            again in a minute.
          </p>
        </Card>
      ) : null}

      <Card className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-medium">Signed in as</h2>
            <p className="mt-1 text-sm text-ink-soft">{user.email}</p>
          </div>
          <Badge tone={isPro ? "green" : "neutral"}>
            {isPro ? "Pro" : "Free"}
          </Badge>
        </div>
      </Card>

      <Card className="p-6">
        <h2 id="upgrade" className="scroll-mt-24 font-medium">
          Plan
        </h2>
        {isPro ? (
          <div className="mt-3 space-y-4">
            <p className="text-sm text-ink-soft">
              You&apos;re on <strong>Pro</strong>
              {profile?.current_period_end
                ? `. It renews on ${new Date(profile.current_period_end).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} unless you cancel`
                : ""}
              . Use Manage billing to switch between monthly and yearly,
              download invoices, or cancel. If you cancel,{" "}
              <strong>every code keeps redirecting</strong>. You only lose the
              Pro extras.
            </p>
            <form action="/api/stripe/portal" method="POST">
              <Button type="submit" variant="ghost">
                Manage billing
              </Button>
            </form>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            <p className="text-sm text-ink-soft">
              Free: 10 codes and short URLs, 1 year of analytics, PNG and SVG
              downloads. Pro: up to 500 combined, full history, CSV export,
              frames and captions, and a print-ready PDF.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <form action="/api/stripe/checkout" method="POST">
                <input type="hidden" name="interval" value="monthly" />
                <Button type="submit" variant="accent" className="w-full">
                  Go Pro monthly: {PRICING.monthly.label}
                </Button>
              </form>
              <form action="/api/stripe/checkout" method="POST">
                <input type="hidden" name="interval" value="yearly" />
                <Button type="submit" variant="ghost" className="w-full">
                  Go Pro yearly: {PRICING.yearly.label}
                </Button>
              </form>
            </div>
            <p className="text-xs text-ink-faint">
              Pro renews automatically every month or every year, whichever
              you pick, until you cancel. Yearly is {PRICING.yearly.note}.
              Stripe shows the exact amount before you pay. Once you&apos;re on
              Pro, cancel any time on this page with Manage billing. Your codes
              keep working either way.
            </p>
          </div>
        )}
      </Card>

      <CustomDomainCard isPro={isPro} domain={domain} />

      <Card className="p-6">
        <h2 className="font-medium">Your data</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Download everything we hold about your codes and scans as JSON.
        </p>
        <a
          href="/api/account/export"
          className="mt-3 inline-block text-sm text-verdigris-deep underline"
        >
          Export my data
        </a>
      </Card>

      <Card className="border-danger/30 p-6">
        <h2 className="font-medium text-danger">Delete account</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Deletes your account, codes, and scan history permanently. Printed
          codes stop redirecting. Active subscriptions are cancelled.
        </p>
        <div className="mt-4">
          <DeleteAccountButton />
        </div>
      </Card>
    </div>
  );
}

function toDomainView(
  row: {
    id: string;
    hostname: string;
    status: string;
    dns_records: unknown;
    verified_at: string | null;
  } | null,
): CustomDomainView | null {
  if (!row) return null;
  const status =
    row.status === "verified" || row.status === "failed"
      ? row.status
      : "pending";
  const records = Array.isArray(row.dns_records)
    ? row.dns_records.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const rec = item as Record<string, unknown>;
        const type = String(rec.type ?? "");
        const name = String(rec.name ?? "");
        const value = String(rec.value ?? "");
        if (!type || !name || !value) return [];
        return [{ type, name, value }];
      })
    : [];
  return {
    id: row.id,
    hostname: row.hostname,
    status,
    dns_records: records,
    verified_at: row.verified_at,
  };
}
