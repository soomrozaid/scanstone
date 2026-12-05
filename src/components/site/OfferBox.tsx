import Link from "next/link";
import { foreverCodeEnabled } from "@/lib/forever-code.server";
import { FOREVER_CODE, PLANS, PRICING } from "@/lib/plans";

/**
 * Top-of-page offer for pages whose readers are replacing a code that was
 * switched off or wrapped in an ad. Every claim here matches /pricing and the
 * terms: free needs no card, redirects keep working if you stop paying, and the
 * Forever code is only mentioned while it is switched on.
 */
export function OfferBox({
  heading,
  intro,
  source,
  tone = "paper",
}: {
  heading: string;
  intro: string;
  /** Short page id, added as utm_content so signups can be traced to the box. */
  source: string;
  tone?: "paper" | "night";
}) {
  const forever = foreverCodeEnabled();
  const q = `utm_source=site&utm_medium=offer&utm_content=${encodeURIComponent(source)}`;
  const night = tone === "night";
  const card = night
    ? "rounded-2xl border border-paper/15 bg-paper/5 p-5"
    : "rounded-2xl border border-line bg-white/70 p-5";
  const muted = night ? "text-paper/75" : "text-ink-soft";
  const primary =
    "inline-flex min-h-11 items-center rounded-full bg-verdigris px-5 text-sm font-medium text-paper transition hover:bg-verdigris-bright hover:text-night";
  const secondary = night
    ? "inline-flex min-h-11 items-center rounded-full border border-paper/25 px-5 text-sm font-medium text-paper transition hover:bg-paper/10"
    : "inline-flex min-h-11 items-center rounded-full border border-ink/20 px-5 text-sm font-medium text-ink transition hover:bg-ink/5";

  return (
    <aside
      aria-labelledby={`offer-${source}`}
      data-testid="offer-box"
      className={`rounded-[28px] p-6 sm:p-8 ${night ? "bg-night text-paper" : "border border-verdigris/30 bg-verdigris/5"}`}
    >
      <p id={`offer-${source}`} className="display text-2xl sm:text-3xl">
        {heading}
      </p>
      <p className={`mt-3 max-w-2xl text-sm leading-relaxed ${muted}`}>{intro}</p>
      <div className={`mt-6 grid gap-3 ${forever ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <div className={card}>
          <p className="font-medium">Free, no card</p>
          <p className={`mt-1 text-sm leading-relaxed ${muted}`}>
            Unlimited static codes, plus {PLANS.free.maxCodes} editable codes or
            short links. No trial, no scan limit, and the redirects keep working
            even if you never pay.
          </p>
          <Link href={`/signup?${q}`} className={`mt-4 ${primary}`}>
            Create a free account
          </Link>
        </div>
        {forever ? (
          <div className={card}>
            <p className="font-medium">Forever code, {FOREVER_CODE.label} once</p>
            <p className={`mt-1 text-sm leading-relaxed ${muted}`}>
              Need an 11th editable code without a subscription? Pay once for one
              more slot (up to {FOREVER_CODE.maxPerAccount}). You can add it from
              your dashboard when you reach {PLANS.free.maxCodes}.
            </p>
            <Link href={`/signup?next=%2Fdashboard%2Fnew&${q}`} className={`mt-4 ${secondary}`}>
              Start free, add one later
            </Link>
          </div>
        ) : null}
        <div className={card}>
          <p className="font-medium">Pro, {PRICING.yearly.label}</p>
          <p className={`mt-1 text-sm leading-relaxed ${muted}`}>
            Or {PRICING.monthly.label}. {PLANS.pro.maxCodes} codes, your logo in
            the code, print-ready PDF, custom endings like scst.one/menu. Cancel
            any time and every code keeps working.
          </p>
          <Link href={`/signup?plan=yearly&${q}`} className={`mt-4 ${secondary}`}>
            Go Pro yearly
          </Link>
        </div>
      </div>
    </aside>
  );
}
