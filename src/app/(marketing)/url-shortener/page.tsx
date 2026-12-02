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

const title = "Free URL Shortener: Short Links That Never Expire, Edit Later";
const description =
  "Turn a long link into a short scst.one link. Free, no card, no ads or preview page. Change where it points later and see click counts. Links don't expire, even if you never pay.";
const path = "/url-shortener";
const CHECKED = "November 30, 2026";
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
  `A scst.one short link has no expiry date on any plan, Free included. Cancelling or downgrading Pro does not switch it off.`,
  `A link stops only if you delete it or your account, if it breaks our rules on malware, phishing or deceptive redirects, or if Scanstone shuts down for good, with at least 90 days' email notice first.`,
  `A free account gets ${FREE} short links or dynamic QR codes in total, with no card and no trial. Pro is ${PRICING.monthly.label} or ${PRICING.yearly.label} for ${PRO}.`,
  `You can change where a link points at any time, on the free plan too. The short link you shared stays the same.`,
  `Each link counts clicks by day, country and device type. Free accounts see the last year. No IP addresses are stored.`,
  `People who open your link go straight to your page. There is no ad, countdown or preview page in front of it.`,
  `Every short link comes with a QR code. In your dashboard you can download it as PNG or SVG.`,
];

const COMPARE: Array<{ label: string; scanstone: string; bitly: string; tinyurl: string }> = [
  {
    label: "Links on the free plan",
    scanstone: `${FREE} in total (shared with dynamic QR codes)`,
    bitly: "5 a month",
    tinyurl: "Free plan on the tinyurl.com domain",
  },
  {
    label: "Do links expire?",
    scanstone: "No, on every plan",
    bitly: "No, Bitly says links never expire",
    tinyurl: "No, TinyURL says links do not expire",
  },
  {
    label: "Change where it points, free",
    scanstone: "Yes",
    bitly: "No, redirects start on Core",
    tinyurl: "No, editing is a paid feature",
  },
  {
    label: "Click counts, free",
    scanstone: "Yes, last year",
    bitly: "No data history on Free",
    tinyurl: "No, analytics are on Pro",
  },
  {
    label: "Anything in front of your link",
    scanstone: "No",
    bitly: "Free plan is listed \"With Ads\"",
    tinyurl: "Not stated on the free plan page",
  },
  {
    label: "Pick your own ending",
    scanstone: "Yes, on Pro (4 to 16 characters)",
    bitly: "3 custom back-halves a month",
    tinyurl: "Yes, custom alias",
  },
  {
    label: "Cheapest plan that lets you edit",
    scanstone: `${PRICING.monthly.label} or ${PRICING.yearly.label}`,
    bitly: "Core, $10 a month billed yearly ($120)",
    tinyurl: "A paid plan such as Pro",
  },
];

const FAQS = [
  {
    q: "Do scst.one short links expire?",
    a: "No. There is no expiry date on any plan, and cancelling Pro does not turn a link off. Our terms say a redirect only ends if you delete it or your account, if it is used for malware, phishing or deceptive redirects, or if Scanstone shuts down for good, and in that last case we email you at least 90 days ahead with a way to export your data. The page you link to also has to stay online.",
  },
  {
    q: "Is this URL shortener really free? What's the catch?",
    a: `A free account includes ${FREE} short links or dynamic QR codes in total, with click counts and no card. We make money from people who need more: Pro is ${PRICING.monthly.label} or ${PRICING.yearly.label} for ${PRO} links or codes and full click history. Going over the free limit or cancelling Pro never switches off a link you already made.`,
  },
  {
    q: "Can I change where a short link goes after I share it?",
    a: "Yes, on every plan. Open the link in your dashboard, paste the new address and save. The scst.one link stays the same, so anything you already posted, printed or texted goes to the new page from the next click.",
  },
  {
    q: "Do I need an account to shorten a link?",
    a: "No. You can make up to 5 short links a day without one, after you tick a box saying you understand the risk. Without an account it is hard for us to keep our promise that the link never expires, and you can't edit it. If you sign up later in the same browser, links you made there move into your account.",
  },
  {
    q: "Will people see an ad or a warning page before my site opens?",
    a: "No. A scst.one link sends people straight to your page. We don't show ads, countdowns or preview screens on any plan.",
  },
  {
    q: "Can I choose the ending of the link, like scst.one/menu?",
    a: "Yes, on Pro. When you create a short URL or a dynamic code in your dashboard, type your own ending, for example menu, and the link becomes scst.one/menu. Endings are 4 to 16 lowercase letters and numbers, and they skip 0, 1, i, l and o because those look alike on a printed sign. If someone already has an ending, you will be asked to pick another. You can't change an ending after you create the link, and a link you delete frees its ending for someone else. Leave the box blank and you get a random 8 character ending. Free accounts and links made without an account always get a random ending. If you cancel Pro, a custom ending you already made keeps redirecting; you just can't create new ones until you are on Pro again.",
  },
  {
    q: "What links can't I shorten?",
    a: "Only normal http and https web addresses. We refuse local or private network addresses, links with a username or password inside them, and hosts on our blocklist, and our terms rule out malware, phishing and deceptive redirects.",
  },
  {
    q: "Can I get a QR code for my short link?",
    a: "Yes. Every short link comes with a QR code, and in your dashboard you can download it as PNG or SVG. Because the code holds the short link, you can change where it goes after printing without reprinting it.",
  },
];

async function ToolWithAuth({ initialUrl }: { initialUrl: string | null }) {
  let signedIn = false;
  try {
    signedIn = Boolean(await getUser());
  } catch {
    signedIn = false;
  }
  return <HomeTool signedIn={signedIn} initialUrl={initialUrl} defaultMode="link" />;
}

function JsonLd() {
  const base = envClient.APP_URL.replace(/\/$/, "");
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Scanstone URL shortener",
      url: `${base}${path}`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      description:
        "Free URL shortener for scst.one short links that never expire. Edit the destination later and see click counts.",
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
        { "@type": "ListItem", position: 2, name: "URL shortener", item: `${base}${path}` },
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

export default async function UrlShortenerPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialUrl = prefillDestinationUrl(params.url) ?? null;
  return (
    <main id="main" tabIndex={-1}>
      <JsonLd />
      <DarkHero glow="75% 30%">
        <Container className="grid items-start gap-10 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1fr_1fr]">
          <div>
            <Breadcrumbs tone="night" items={[{ label: "URL shortener" }]} />
            <Eyebrow tone="verdigris" className="rise !text-verdigris-bright">
              Free URL shortener · scst.one
            </Eyebrow>
            <h1 className="display mt-6 max-w-3xl text-[clamp(2.6rem,6vw,5.2rem)] leading-[0.95] tracking-[-0.03em]">
              <SplitWords text="Shorten a link." start={60} />{" "}
              <span className="block">
                <SplitWords text="It won't expire." start={260} wordClass="italic text-verdigris-bright" />
              </span>
            </h1>
            <p className="rise mt-6 max-w-xl text-lead text-paper/80 [animation-delay:400ms]">
              Paste a long web address and get a short scst.one link for a
              text, an email, a bio or a printed sign. With a free account you
              can change where it goes later and see how many people clicked.
              No card, no trial, and no ad page in front of your link.
            </p>
          </div>
          <div id="shortener" className="w-full max-w-xl lg:justify-self-end">
            <Suspense fallback={<HomeTool signedIn={false} initialUrl={initialUrl} defaultMode="link" />}>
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
              Do scst.one links expire?
            </h2>
            <p className="mt-5 max-w-xl text-lead text-ink-soft">
              No. A scst.one link keeps sending people to your page on every
              plan, including Free, and it keeps working if you cancel Pro or
              go over a limit. That promise is written into our{" "}
              <Link href="/terms" className="text-verdigris-deep underline underline-offset-4">
                terms
              </Link>
              , not just this page.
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
          <h2 id="steps-h" className="display mt-5 text-h2">From long link to short link</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              ["Paste", "Put the full web address in the box above and press Create short link. Sign in first if you want to edit it later."],
              ["Share", "Copy the scst.one link or download its QR code. Use it in posts, emails, texts, flyers or on packaging."],
              ["Change it later", "Page moved? Open the link in your dashboard and point it somewhere new. Everyone who clicks the old link lands on the new page."],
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

      <section aria-labelledby="compare-h" className="py-20 sm:py-28">
        <Container>
          <Eyebrow>Compared</Eyebrow>
          <h2 id="compare-h" className="display mt-5 text-h2">Scanstone, Bitly and TinyURL on their free plans</h2>
          <p className="mt-5 max-w-2xl text-ink-soft">
            All three keep links working with no expiry date. The difference is
            what you can do after you share one. Taken from each company&apos;s
            own pages on {CHECKED}. Prices are in US dollars and can change, so
            check before you decide.
          </p>
          <div className="mt-10 overflow-x-auto rounded-[22px] border border-line bg-white/60">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Free URL shortener plans compared</caption>
              <thead className="border-b border-line text-ink">
                <tr>
                  <th scope="col" className="p-4 font-medium"> </th>
                  <th scope="col" className="p-4 font-medium">Scanstone</th>
                  <th scope="col" className="p-4 font-medium">Bitly</th>
                  <th scope="col" className="p-4 font-medium">TinyURL</th>
                </tr>
              </thead>
              <tbody className="text-ink-soft">
                {COMPARE.map((r) => (
                  <tr key={r.label} className="border-b border-line last:border-0">
                    <th scope="row" className="p-4 font-medium text-ink">{r.label}</th>
                    <td className="p-4">{r.scanstone}</td>
                    <td className="p-4">{r.bitly}</td>
                    <td className="p-4">{r.tinyurl}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-ink-faint">
            Sources: Bitly{" "}
            <a href="https://bitly.com/pages/pricing" className="underline" rel="noopener">pricing</a>{" "}
            and{" "}
            <a href="https://support.bitly.com/hc/en-us/articles/12231200298125" className="underline" rel="noopener">
              &ldquo;Do Bitly Codes ever expire?&rdquo;
            </a>
            ; TinyURL{" "}
            <a href="https://helpdesk.tinyurl.com/faqs/do-tinyurls-expire" className="underline" rel="noopener">
              &ldquo;How long will my TinyURL be available?&rdquo;
            </a>
            ,{" "}
            <a href="https://helpdesk.tinyurl.com/faqs/whats-included-in-tinyurl-free-plan" className="underline" rel="noopener">
              free plan
            </a>{" "}
            and{" "}
            <a href="https://tinyurl.com/blog/change-destination-short-links-tinyurl-free/" className="underline" rel="noopener">
              editing on the free plan
            </a>
            . Checked {CHECKED}. More on Bitly&apos;s free plan in{" "}
            <Link href="/blog/bitly-qr-code-ad-preview-page" className="underline">
              why a Bitly QR code shows a preview page
            </Link>
            .
          </p>
        </Container>
      </section>

      <section aria-labelledby="short-faq" data-nav="dark" className="night-portal relative overflow-hidden bg-night py-24 text-paper sm:py-32">
        <div className="aurora pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <Container className="relative grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-copper-bright">FAQ</p>
            <h2 id="short-faq" className="display mt-6 text-h2">Short links, explained</h2>
            <div className="mt-6 text-sm leading-relaxed text-paper/80 [&_a]:!text-verdigris-bright">
              Need a code for print instead? The{" "}
              <Link href="/qr-code-generator" className="underline">free QR code generator</Link>{" "}
              makes static codes with no account, and the{" "}
              <Link href="/dynamic-qr-code-generator" className="underline">dynamic QR code generator</Link>{" "}
              makes codes you can edit after printing. For menus, see{" "}
              <Link href="/restaurant-menu-qr-code" className="underline">restaurant menu QR codes</Link>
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
          title="Share a link you can still fix later."
          body={`${FREE} short links or dynamic QR codes are free with an account. No card, and they keep working if you never pay.`}
          primary={{ href: "/signup", label: "Create a free account" }}
          secondary={{ href: "#shortener", label: "Shorten a link now" }}
        />
      </div>
    </main>
  );
}
