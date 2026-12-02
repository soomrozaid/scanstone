import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { HomeTool } from "@/components/hero/HomeTool";
import { DarkHero } from "@/components/cinema/DarkHero";
import { SplitWords } from "@/components/cinema/SplitWords";
import { Container, Eyebrow } from "@/components/site/primitives";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Faq } from "@/components/site/Faq";
import { CtaBand } from "@/components/site/CtaBand";
import { getUser } from "@/lib/supabase/server";
import { prefillDestinationUrl } from "@/lib/prefill-url";
import { PLANS, PRICING } from "@/lib/plans";
import { envClient } from "@/config/env.client";

const title = "Free Dynamic QR Code Generator: Edit After Printing, No Scan Limit";
const description =
  "Make a dynamic QR code you can change after it's printed. 10 free with an account, no card, no trial, no scan limit and no ad page. Codes keep working if you never pay.";
const path = "/dynamic-qr-code-generator";
const CHECKED = "December 2, 2026";
const FREE = PLANS.free.maxCodes;
const PRO = PLANS.pro.maxCodes;

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: path },
  openGraph: {
    title,
    description,
    url: path,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Scanstone" }],
  },
};

const KEY_FACTS = [
  `A free Scanstone account includes ${FREE} dynamic QR codes or short links in total. No card and no trial.`,
  "There is no scan limit on any plan, and nothing is shown to people before your page opens. No ad, countdown or logo screen.",
  "You can change where a code points at any time, on the free plan too. The printed pattern stays the same.",
  "Each code counts scans by day, country and device type. Free accounts see the last year; Pro sees full history. No cookies on scans and no stored IP addresses.",
  `Codes keep redirecting if you cancel Pro, stop paying or go over a limit. That is in section 2 of our terms.`,
  "Download the code as PNG or vector SVG on the free plan, with your own colors and module shapes.",
  `Pro is ${PRICING.monthly.label} or ${PRICING.yearly.label} for ${PRO} codes, with a center logo, frames, a print-ready PDF and custom endings like scst.one/menu.`,
];

const COMPARE: Array<{
  label: string;
  scanstone: string;
  qrdx: string;
  hovercode: string;
  qrtiger: string;
  qrcg: string;
}> = [
  {
    label: "Dynamic codes free",
    scanstone: `${FREE} in total (shared with short links)`,
    qrdx: "10",
    hovercode: "3 in total",
    qrtiger: "3",
    qrcg: "None after the 14-day trial",
  },
  {
    label: "Scan limit on free codes",
    scanstone: "None",
    qrdx: "None",
    hovercode: "None",
    qrtiger: "500 per code, then it stops working",
    qrcg: "Trial codes are switched off when the trial ends",
  },
  {
    label: "What people see when they scan",
    scanstone: "Your page",
    qrdx: "Your page, no ads",
    hovercode: "Your page, no ads",
    qrtiger: "A small QR TIGER logo pop-up on free codes",
    qrcg: "A service page once trial codes are switched off",
  },
  {
    label: "Scan history on free",
    scanstone: "1 year",
    qrdx: "1 year",
    hovercode: "3 months",
    qrtiger: "Scan counts and locations",
    qrcg: "Trial only",
  },
  {
    label: "If you stop paying",
    scanstone: "Every code keeps redirecting",
    qrdx: "Every code keeps redirecting",
    hovercode: "First 3 codes stay active, the rest go inactive",
    qrtiger: "All dynamic codes become invalid",
    qrcg: "Codes redirect 30 days past the paid period, then go to a service page",
  },
  {
    label: "Cheapest paid plan",
    scanstone: `${PRICING.monthly.label} or ${PRICING.yearly.label}, ${PRO} codes`,
    qrdx: "$5 a month or $48 a year, unlimited codes",
    hovercode: "$12 a month or $120 a year, 100 codes",
    qrtiger: "Listed from US$7 a month, 12 codes",
    qrcg: "See its pricing page; prices vary by region",
  },
];

const FAQS = [
  {
    q: "What is a dynamic QR code?",
    a: "A dynamic QR code holds a short link instead of your web address. When someone scans it, the short link sends them on to the page you picked. Because the page you picked is saved in your account and not in the printed pattern, you can change it later without reprinting, and every scan can be counted. A Scanstone dynamic code holds a scst.one link.",
  },
  {
    q: "Is a dynamic QR code really free here? What's the catch?",
    a: `A free account includes ${FREE} dynamic codes or short links in total, with no card, no trial and no scan limit. We make money from people who need more: Pro is ${PRICING.monthly.label} or ${PRICING.yearly.label} for ${PRO} codes, full scan history, a center logo, frames and a print-ready PDF. Going over the free limit or cancelling Pro never switches off a code you already made.`,
  },
  {
    q: "Do dynamic QR codes expire?",
    a: "They can with some companies, because a dynamic code only works while the company behind the short link keeps it on. Some switch codes off when a free trial ends or when you stop paying. Scanstone doesn't: our terms say a redirect only ends if you delete it or your account, if it is used for malware, phishing or deceptive redirects, or if Scanstone shuts down for good, and in that last case we email you at least 90 days ahead. The page you link to also has to stay online.",
  },
  {
    q: "How do I make a dynamic QR code?",
    a: "Paste your link in the box at the top of this page to preview the code, then choose Create a free account and save it as an editable code. The link you typed comes with you. If you already have an account, sign in and use New dynamic code in your dashboard. Download it as PNG or SVG and print it.",
  },
  {
    q: "Can I change where my QR code goes after printing it?",
    a: "Yes, if it is a dynamic code. Open it in your dashboard, paste the new address and save. The next scan opens the new page. A static code can't be changed because the address is written into the pattern itself, and no company can change one for you.",
  },
  {
    q: "Should I use a static or a dynamic QR code?",
    a: "Use static if the address will never change and you don't need scan counts: it needs no account and nothing can switch it off. Use dynamic for menus, flyers, packaging, signs and anything else that may need a new link after it is printed, or when you want to know how many people scanned it.",
  },
  {
    q: "Can I put my logo in a dynamic QR code?",
    a: "Yes, on Pro. Pro adds a center logo, frames with a short caption, separate corner styles and a print-ready PDF. Free codes can use your own colors and module shapes and download as PNG or SVG.",
  },
  {
    q: "Can I move a dynamic QR code from another company to Scanstone?",
    a: "Not the printed code itself. It holds a short link on the other company's domain, so only that company can keep it working. If you control the address inside it, you can point that address somewhere new. Otherwise make a new code here and replace the old one, with a sticker over it if you can't reprint.",
  },
];

async function ToolWithAuth({ initialUrl }: { initialUrl: string | null }) {
  let signedIn = false;
  try {
    signedIn = Boolean(await getUser());
  } catch {
    signedIn = false;
  }
  return <HomeTool signedIn={signedIn} initialUrl={initialUrl} defaultMode="qr" />;
}

function JsonLd() {
  const base = envClient.APP_URL.replace(/\/$/, "");
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Scanstone dynamic QR code generator",
      url: `${base}${path}`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      description:
        "Free dynamic QR codes you can edit after printing, with scan counts, no scan limit and no ad page. Codes keep redirecting if you stop paying.",
      offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
        { "@type": "Offer", name: "Pro monthly", price: String(PRICING.monthly.amount), priceCurrency: PRICING.currency },
        { "@type": "Offer", name: "Pro yearly", price: String(PRICING.yearly.amount), priceCurrency: PRICING.currency },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
        { "@type": "ListItem", position: 2, name: "Dynamic QR code generator", item: `${base}${path}` },
      ],
    },
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export default async function DynamicQrPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialUrl = prefillDestinationUrl(params.url) ?? null;
  return (
    <main id="main" tabIndex={-1}>
      <JsonLd />
      <DarkHero glow="70% 30%">
        <Container className="grid items-start gap-10 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1fr_1fr]">
          <div>
            <Breadcrumbs tone="night" items={[{ label: "Dynamic QR code generator" }]} />
            <Eyebrow tone="verdigris" className="rise !text-verdigris-bright">
              Free dynamic QR codes · scst.one
            </Eyebrow>
            <h1 className="display mt-6 max-w-3xl text-[clamp(2.6rem,6vw,5.2rem)] leading-[0.95] tracking-[-0.03em]">
              <SplitWords text="Dynamic QR code generator." start={60} />{" "}
              <span className="block">
                <SplitWords text="Change it after you print it." start={300} wordClass="italic text-verdigris-bright" />
              </span>
            </h1>
            <p className="rise mt-6 max-w-xl text-lead text-paper/80 [animation-delay:400ms]">
              Paste your link to see the code, then save it to a free account
              as an editable code. Point it at a new page whenever you like and
              see how many people scanned it. {FREE} codes are free, with no
              card, no trial and no scan limit, and they keep working if you
              never pay.
            </p>
          </div>
          <div id="generator" className="w-full max-w-xl lg:justify-self-end">
            <Suspense fallback={<HomeTool signedIn={false} initialUrl={initialUrl} defaultMode="qr" />}>
              <ToolWithAuth initialUrl={initialUrl} />
            </Suspense>
          </div>
        </Container>
      </DarkHero>

      <section aria-labelledby="answer-h" className="py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <Eyebrow>Short answer</Eyebrow>
            <h2 id="answer-h" className="display mt-5 text-h2">
              What is a dynamic QR code?
            </h2>
            <p className="mt-5 max-w-xl text-lead text-ink-soft">
              It is a QR code that holds a short link instead of your web
              address, so you can change where it goes after it is printed and
              count the scans. The catch with most companies is that the short
              link is theirs, and they switch it off when a trial ends or you
              stop paying. Scanstone codes keep redirecting either way, and that
              is written into our{" "}
              <Link href="/terms" className="text-verdigris-deep underline underline-offset-4">
                terms
              </Link>
              .
            </p>
          </div>
          <div>
            <h3 className="display text-2xl">Key facts</h3>
            <ul className="mt-5 list-disc space-y-3 pl-5 text-ink-soft">
              {KEY_FACTS.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <section aria-labelledby="steps-h" className="border-y border-line bg-paper-deep/40 py-20 sm:py-28">
        <Container>
          <Eyebrow>How it works</Eyebrow>
          <h2 id="steps-h" className="display mt-5 text-h2">Make one in about a minute</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              ["Paste your link", "Put the web address in the box above to see the code. A menu, a booking page, a PDF, a form: any normal http or https link."],
              ["Save it as editable", "Choose Create a free account and save it as an editable code. Your link comes with you. Signed in already? Use New dynamic code in your dashboard."],
              ["Print, then change it any time", "Download PNG or SVG and print it. Menu moved or the event changed? Paste the new address in your dashboard and the same printed code opens it."],
            ].map(([h, body], k) => (
              <li key={h} className="rounded-[22px] border border-line bg-white/50 p-7">
                <span className="font-mono text-xs text-copper">0{k + 1}</span>
                <h3 className="display mt-3 text-2xl">{h}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-labelledby="which-h" className="py-20 sm:py-28">
        <Container className="grid gap-10 lg:grid-cols-2">
          <div>
            <Eyebrow>Static or dynamic</Eyebrow>
            <h2 id="which-h" className="display mt-5 text-h2">Which one do you need?</h2>
            <p className="mt-5 max-w-xl text-ink-soft">
              Both open a page when scanned. The difference is what happens
              after you print.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[22px] border border-line bg-white/50 p-7">
              <h3 className="display text-2xl">Static</h3>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
                <li>Your address is written into the pattern</li>
                <li>Can&apos;t be changed after printing</li>
                <li>No scan counts</li>
                <li>No account, and nothing can switch it off</li>
              </ul>
              <p className="mt-4 text-sm">
                <Link href="/qr-code-generator" className="text-verdigris-deep underline underline-offset-4">
                  Free static QR code generator
                </Link>
              </p>
            </div>
            <div className="rounded-[22px] border border-line bg-white/50 p-7">
              <h3 className="display text-2xl">Dynamic</h3>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
                <li>Holds a short scst.one link</li>
                <li>Change where it goes any time</li>
                <li>Counts scans by day, country and device</li>
                <li>Free account, {FREE} codes included</li>
              </ul>
              <p className="mt-4 text-sm">
                <Link href="/signup" className="text-verdigris-deep underline underline-offset-4">
                  Create a free account
                </Link>
              </p>
            </div>
          </div>
        </Container>
      </section>

      <section aria-labelledby="compare-h" className="border-t border-line py-20 sm:py-28">
        <Container>
          <Eyebrow>Compared</Eyebrow>
          <h2 id="compare-h" className="display mt-5 text-h2">Free dynamic QR codes, compared</h2>
          <p className="mt-5 max-w-2xl text-ink-soft">
            What five generators give you for free, and what happens to a
            printed code later. Taken from each company&apos;s own pricing and
            help pages on {CHECKED}. Prices are in US dollars and can change, so
            check before you decide. To be fair: QRdx&apos;s free plan is close to
            ours and its paid plans cost less.
          </p>
          <div className="mt-10 overflow-x-auto rounded-[22px] border border-line bg-white/60">
            <table className="w-full min-w-[860px] text-left text-sm">
              <caption className="sr-only">Free dynamic QR code plans compared</caption>
              <thead className="border-b border-line text-ink">
                <tr>
                  <th scope="col" className="p-4 font-medium"> </th>
                  <th scope="col" className="p-4 font-medium">Scanstone</th>
                  <th scope="col" className="p-4 font-medium">QRdx</th>
                  <th scope="col" className="p-4 font-medium">Hovercode</th>
                  <th scope="col" className="p-4 font-medium">QR TIGER</th>
                  <th scope="col" className="p-4 font-medium">QR Code Generator (QRCG)</th>
                </tr>
              </thead>
              <tbody className="text-ink-soft">
                {COMPARE.map((r) => (
                  <tr key={r.label} className="border-b border-line last:border-0">
                    <th scope="row" className="p-4 font-medium text-ink">{r.label}</th>
                    <td className="p-4">{r.scanstone}</td>
                    <td className="p-4">{r.qrdx}</td>
                    <td className="p-4">{r.hovercode}</td>
                    <td className="p-4">{r.qrtiger}</td>
                    <td className="p-4">{r.qrcg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-ink-faint">
            Sources: QRdx{" "}
            <a href="https://qrdx.dev/pricing" className="underline" rel="noopener">pricing</a>
            ; Hovercode{" "}
            <a href="https://hovercode.com/pricing/" className="underline" rel="noopener">pricing</a>
            ; QR TIGER{" "}
            <a href="https://www.qrcode-tiger.com/pricing" className="underline" rel="noopener">pricing</a>
            ,{" "}
            <a href="https://qrtiger.helpscoutdocs.com/article/201-is-using-qr-tiger-free" className="underline" rel="noopener">
              &ldquo;Is using QR Tiger free?&rdquo;
            </a>{" "}
            and{" "}
            <a href="https://qrtiger.helpscoutdocs.com/article/97-what-happens-if-my-paid-subscription-expires-or-if-i-cancel-my-subscription" className="underline" rel="noopener">
              what happens if you cancel
            </a>
            ; QR Code Generator{" "}
            <a href="https://www.qr-code-generator.com/pricing/" className="underline" rel="noopener">pricing</a>
            ,{" "}
            <a href="https://support.qr-code-generator.com/hc/en-us/articles/7665013224205" className="underline" rel="noopener">
              trial deactivation
            </a>{" "}
            and{" "}
            <a href="https://support.qr-code-generator.com/hc/en-us/articles/7665399659277" className="underline" rel="noopener">
              cancelling
            </a>
            . Checked {CHECKED}. More on what each company does when you cancel in{" "}
            <Link href="/blog/what-happens-to-qr-codes-when-you-cancel" className="underline">
              What happens to your QR codes when you cancel?
            </Link>
          </p>
        </Container>
      </section>

      <section aria-labelledby="dyn-faq" data-nav="dark" className="night-portal relative overflow-hidden bg-night py-24 text-paper sm:py-32">
        <div className="aurora pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <Container className="relative grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-copper-bright">FAQ</p>
            <h2 id="dyn-faq" className="display mt-6 text-h2">Dynamic QR codes, explained</h2>
            <div className="mt-6 text-sm leading-relaxed text-paper/80 [&_a]:!text-verdigris-bright">
              Only need a link to share, not a code? Use the{" "}
              <Link href="/url-shortener" className="underline">URL shortener</Link>
              . For menus, see{" "}
              <Link href="/restaurant-menu-qr-code" className="underline">restaurant menu QR codes</Link>
              . Why some codes stop working:{" "}
              <Link href="/blog/qr-code-subscription-trap" className="underline">the QR code subscription trap</Link>
              . Full plan limits are on{" "}
              <Link href="/pricing" className="underline">pricing</Link>
              .
            </div>
          </div>
          <Faq items={FAQS} tone="night" />
        </Container>
      </section>

      <div className="pt-24 sm:pt-32">
        <CtaBand
          title="Print a code you can still fix later."
          body={`${FREE} dynamic QR codes are free with an account. No card, no scan limit, and they keep working if you never pay.`}
          primary={{ href: "/signup", label: "Create a free account" }}
          secondary={{ href: "#generator", label: "Make a code now" }}
        />
      </div>
    </main>
  );
}
