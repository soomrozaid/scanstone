import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { limitsFor, visibleHistoryDays } from "@/lib/plans";
import { designSchema } from "@/lib/validate";
import {
  bucketByDay,
  breakdown,
  countryName,
  type ScanRow,
} from "@/lib/analytics";
import { getShortUrl } from "@/lib/short-url";
import { Card, Badge } from "@/components/ui";
import { CodeForm } from "@/components/dashboard/CodeForm";
import { DownloadButtons } from "@/components/dashboard/DownloadButtons";
import { DeleteCodeButton } from "@/components/dashboard/DeleteCodeButton";
import {
  ForeverOffer,
  ForeverPending,
  ForeverReady,
} from "@/components/dashboard/ForeverOffer";
import { fetchPlanAndSlots } from "@/lib/profile-limits";
import { foreverOffer } from "@/lib/forever-code";
import { foreverCodeEnabled } from "@/lib/forever-code.server";
import { CopyUrlButton } from "@/components/dashboard/CopyUrlButton";
import { ScanChart } from "@/components/analytics/ScanChart";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { renderBrandedSvg } from "@/lib/qr/branded-svg";
import type { QRDesign } from "@/lib/validate";
import { loadLogoHref } from "@/lib/qr/logo-server";
import { withLogo } from "@/lib/qr/logo";

export const metadata: Metadata = {
  title: "Code & link details",
  robots: { index: false },
};

const SCAN_FETCH_CAP = 5000;

export default async function CodeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; unlocked?: string }>;
}) {
  const { id } = await params;
  const { created, unlocked } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [profile, { data: code }] = await Promise.all([
    fetchPlanAndSlots(supabase, user.id),
    supabase
      .from("qr_codes")
      .select("id, slug, name, destination_url, design, scan_count, created_at")
      .eq("id", id)
      .single(),
  ]);
  if (!code) notFound();

  const { count: used } = await supabase
    .from("qr_codes")
    .select("id", { count: "exact", head: true });
  const limits = limitsFor(profile.plan, profile.extra_code_slots);
  const readOnly = (used ?? 0) > limits.maxCodes;
  // Over the cap on Free: offer a Forever code (only when selling is on).
  const offer = foreverOffer({
    plan: profile.plan,
    extraSlots: profile.extra_code_slots,
    used: used ?? 0,
    action: "edit",
    enabled: foreverCodeEnabled(),
  });
  const showReady =
    unlocked === "1" && !readOnly && profile.extra_code_slots > 0;
  const isPro = profile.plan === "pro";
  const hasFullHistory = !Number.isFinite(limits.historyDays);
  const chartDays = visibleHistoryDays(limits.historyDays);
  // Server component: per-request clock read is intentional.
  const cutoff = hasFullHistory
    ? null
    : // eslint-disable-next-line react-hooks/purity
      new Date(Date.now() - limits.historyDays * 86400_000).toISOString();

  let scansQuery = supabase
    .from("scans")
    .select("scanned_at, country, device, os, referer")
    .eq("code_id", id);
  if (cutoff) scansQuery = scansQuery.gte("scanned_at", cutoff);
  const { data: scans } = await scansQuery
    .order("scanned_at", { ascending: false })
    .limit(SCAN_FETCH_CAP);

  const rows: ScanRow[] = scans ?? [];
  const series = bucketByDay(rows, chartDays);
  const design = designSchema.parse(code.design ?? {});
  const logoHref = await loadLogoHref(supabase, design.logo);
  const shortUrl = getShortUrl(code.slug);
  const countries = breakdown(rows, "country").map((b) => ({
    ...b,
    label: countryName(b.label),
  }));

  return (
    <div>
      <nav aria-label="Breadcrumb" className="text-sm text-ink-faint">
        <Link href="/dashboard" className="hover:text-ink">
          Codes &amp; links
        </Link>{" "}
        / <span className="text-ink-soft">{code.name}</span>
      </nav>

      {created ? (
        <Card className="mt-4 border-verdigris/40 bg-verdigris/5 p-4">
          <p className="text-sm text-verdigris-deep">
            <strong>
              {created === "link"
                ? "Your short URL is ready."
                : "Set in stone."}
            </strong>{" "}
            Copy your link to share it, or download the QR code below. Both will
            redirect for as long as Scanstone exists, whatever happens to your
            plan.
          </p>
        </Card>
      ) : null}

      <div className="mt-6 grid gap-8 lg:grid-cols-[340px_1fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="engraved text-xl font-semibold">Short URL</h2>
            <p
              data-testid="short-url"
              className="my-3 break-all select-all font-mono text-sm text-ink-soft"
            >
              {shortUrl}
            </p>
            <CopyUrlButton url={shortUrl} />
            <p className="mt-3 break-all text-sm text-ink-soft">
              <span className="text-ink-faint">Opens: </span>
              <span data-testid="code-destination">{code.destination_url}</span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink-faint">
              Share this link anywhere. Clicks and QR scans appear together
              below.
            </p>
          </Card>
          <Card className="p-5">
            <div className="mx-auto max-w-60">
              <div data-testid="code-qr">
                {/* live QR for this code */}
                <CodeQR data={shortUrl} design={design} logoHref={logoHref} />
              </div>
            </div>
            <div className="mt-4">
              <DownloadButtons
                data={shortUrl}
                design={design}
                filename={`scanstone-${code.slug}`}
                svgAllowed={limits.svgDownload}
                pdfAllowed={limits.brandedCodes}
                logoHref={logoHref}
              />
            </div>
          </Card>
          <DeleteCodeButton id={code.id} name={code.name} />
        </div>

        <div className="space-y-10">
          <section aria-labelledby="analytics-h">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="analytics-h" className="engraved text-xl font-semibold">
                Scans &amp; clicks
              </h2>
              <div className="flex items-center gap-3">
                <Badge tone="green">{code.scan_count} all-time</Badge>
                {isPro ? (
                  <a
                    href={`/api/codes/${code.id}/export`}
                    className="text-sm text-verdigris-deep underline"
                  >
                    Export CSV
                  </a>
                ) : null}
              </div>
            </div>
            <div className="mt-4">
              <ScanChart
                series={series}
                title={chartDays === 365 ? "Last year" : `Last ${chartDays} days`}
                eventLabel="scans and clicks"
              />
            </div>
            {!isPro ? (
              <p className="mt-2 text-xs text-ink-faint">
                Free plan shows the last year. Every scan and click is still
                being recorded, so{" "}
                <Link href="/account#upgrade" className="underline">
                  upgrade
                </Link>{" "}
                to unlock your full history and CSV export.
              </p>
            ) : null}
            <div className="mt-6 grid gap-6 sm:grid-cols-3">
              <BreakdownList title="Countries" items={countries} />
              <BreakdownList
                title="Devices"
                items={breakdown(rows, "device")}
              />
              <BreakdownList
                title="Sources"
                items={breakdown(rows, "referer")}
              />
            </div>
          </section>

          <section aria-labelledby="edit-h">
            <h2 id="edit-h" className="engraved text-xl font-semibold">
              Edit
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Change the destination. Your short URL and printed code keep
              working.
            </p>
            {offer.show ? (
              <div className="mt-5">
                {unlocked === "1" ? (
                  <ForeverPending />
                ) : (
                  <ForeverOffer
                    variant={offer.variant}
                    used={offer.used}
                    extraSlots={offer.extraSlots}
                    over={offer.over}
                    from={{ kind: "edit", id: code.id }}
                  />
                )}
              </div>
            ) : null}
            {showReady ? (
              <div className="mt-5">
                <ForeverReady />
              </div>
            ) : null}
            <div className="mt-5">
              <CodeForm
                readOnly={readOnly}
                isPro={isPro}
                initialLogoHref={logoHref}
                mode="edit"
                initial={{
                  id: code.id,
                  name: code.name,
                  destination_url: code.destination_url,
                  design,
                  slug: code.slug,
                }}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function CodeQR({
  data,
  design,
  logoHref,
}: {
  data: string;
  design: QRDesign;
  logoHref: string | null;
}) {
  const svg = renderBrandedSvg(data, withLogo(design, logoHref));
  return (
    <div
      className="overflow-hidden rounded-md border border-line bg-white"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
