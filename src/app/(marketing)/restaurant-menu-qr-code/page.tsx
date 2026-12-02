import type { Metadata } from "next";
import Link from "next/link";
import { HeroStage } from "@/components/hero/HeroStage";
import { CinemaHero } from "@/components/cinema/CinemaHero";
import { SplitWords } from "@/components/cinema/SplitWords";
import { renderQRSvg } from "@/lib/qr/svg";
import { MarketingLink } from "@/components/marketing/MarketingLink";
import { Container, Eyebrow, Fig } from "@/components/site/primitives";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Reveal } from "@/components/site/Reveal";
import { Faq } from "@/components/site/Faq";
import { StackCards } from "@/components/cinema/StackCards";
import { DayCycle } from "@/components/cinema/DayCycle";
import { AssembleQR } from "@/components/cinema/AssembleQR";
import { CtaBand } from "@/components/site/CtaBand";
import { TrialSim } from "@/components/home/TrialSim";
import { envClient } from "@/config/env.client";
import { TableCardMaker } from "@/components/free-tool/TableCardMaker";

const title = "Restaurant Menu QR Code: Free, No Trial, Edit After Printing";
const description =
  "Make a free QR code for your restaurant menu and print table cards with it, numbered per table. Change the menu link later without reprinting, with 10 free dynamic codes.";
const path = "/restaurant-menu-qr-code";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: {
    title,
    description,
    url: path,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Scanstone" }],
  },
};

const questions = [
  {
    q: "How do I make a QR code for a restaurant menu?",
    a: "Put your menu on a publicly accessible webpage or PDF URL, create a dynamic QR code with that URL in Scanstone, then download and test it before printing. Scanstone links to your menu; it does not host PDFs or build a menu website.",
  },
  {
    q: "Can I change my menu after printing the QR code?",
    a: "Yes. For a dynamic code, edit the destination URL in your dashboard. The printed QR pattern stays the same. If you update the menu content at the same URL, you do not need to change the destination at all.",
  },
  {
    q: "Is a static or dynamic QR code better for a menu?",
    a: "Use a static code if you control a permanent menu URL and do not need scan analytics. Use a dynamic code if the URL might change or you want scan counts. Static codes are free without an account; the free account includes 10 dynamic codes or short links in total.",
  },
  {
    q: "What happens if I cancel my Scanstone subscription?",
    a: "Cancellation does not disable your redirects. You lose Pro features, but your existing codes still redirect. Deleting a code or your account stops its redirects, and your menu website must remain available.",
  },
  {
    q: "Can my QR menu just be a photo or PDF of the menu?",
    a: "Yes, and guests often prefer it. A plain PDF or image link opens fast and skips cookie banners, pop-ups and app downloads. Scanstone sends guests straight to whatever link you choose, with no page of ours in between.",
  },
  {
    q: "How do I print QR code table cards for my restaurant?",
    a: "Paste your menu link into the table card maker on this page, add your name and table numbers if you want them, then print. Two 4 × 6 inch cards fit on a letter page, so they slide into standard acrylic stands and photo frames. Print one, scan it from a seat, then print the rest.",
  },
  {
    q: "How big should the QR code be on a table card?",
    a: "On these 4 × 6 inch cards the code prints a little under 3 inches wide, which phones read easily from across a table. Keep the white border around the code, use matte paper or lamination so lights don't cause glare, and print the menu link underneath for guests who can't scan.",
  },
  {
    q: "We already have a menu QR code. Do we need a new one?",
    a: "Not if it works. Scan it and look at the address your phone shows. If it's your own website or PDF, it can't be switched off by anyone else. If it starts with a QR company's short link, find out what happens to it when that company's trial or plan ends, before it stops working on a busy night.",
  },
  {
    q: "Do guests need an app or an account?",
    a: "Guests do not need a Scanstone account. They can scan the code with a compatible phone camera and open your menu in their browser. Make sure the menu itself is public and does not require a login.",
  },
];

export default function RestaurantMenuPage() {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: `${envClient.APP_URL}${path}`,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Menu table card maker",
      description:
        "Free tool that turns a menu link into printable 4 x 6 inch QR code table cards, with optional table numbers. Runs in the browser, no account.",
      url: `${envClient.APP_URL}${path}#table-cards`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (web browser)",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      publisher: { "@type": "Organization", name: "Scanstone", url: envClient.APP_URL },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: questions.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: envClient.APP_URL,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Restaurant menu QR codes",
          item: `${envClient.APP_URL}${path}`,
        },
      ],
    },
  ];
  return (
    <main id="main" tabIndex={-1}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(data).replace(/</g, "\\u003c"),
        }}
      />
      <CinemaHero
        layout="tool"
        url={`${envClient.APP_URL}/demo`}
        dests={[
          { biz: "Lunch", url: "yourcafe.ca/menu", note: "" },
          { biz: "Weekend", url: "yourcafe.ca/brunch", note: "" },
          { biz: "Happy hour", url: "yourcafe.ca/drinks", note: "" },
          { biz: "Holidays", url: "yourcafe.ca/holiday.pdf", note: "" },
        ]}
        poster={
          <div
            className="aspect-square w-full [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{
              __html: renderQRSvg(`${envClient.APP_URL}/demo`, { fg: "#171512", bg: "#efe7d6", quietZone: 3 }),
            }}
          />
        }
      >
        <Container className="w-full py-6 sm:py-8">
          <div className="max-w-3xl">
            <Breadcrumbs tone="night" items={[{ label: "For restaurants and cafés" }]} />
            <h1 className="display mt-6 text-[clamp(3rem,7.4vw,6.8rem)] leading-[0.92] tracking-[-0.03em] text-paper">
              <SplitWords text="Change the menu." start={80} />
              <br />
              <SplitWords text="Keep the QR code." start={320} wordClass="italic text-verdigris-bright" />
            </h1>
            <p className="mt-7 max-w-xl text-lead text-paper/80">
              A dynamic restaurant menu QR code lets you change the menu link
              after printing. Keep the same table cards, update the
              destination, and see how often guests scan.
            </p>
            <div className="rise mt-9 flex flex-wrap gap-3 [animation-delay:650ms]">
              <span data-magnetic className="inline-block">
                <MarketingLink
                  placement="restaurant_hero"
                  action="signup"
                  href="/signup"
                  variant="accent"
                  className="!inline-flex !min-h-11 !items-center !rounded-full !bg-verdigris-bright px-7 text-base !text-night hover:!bg-paper"
                >
                  Create a free menu code
                </MarketingLink>
              </span>
              <span data-magnetic className="inline-block">
                <MarketingLink
                  placement="restaurant_hero"
                  action="static_generator"
                  href="/qr-code-generator"
                  variant="ghost"
                  className="!inline-flex !min-h-11 !items-center !rounded-full border border-paper/25 px-7 text-base !text-paper hover:!bg-paper/10"
                >
                  Use a static code
                </MarketingLink>
              </span>
            </div>
            <p className="mt-5 text-sm text-paper/80">
              10 editable codes or short links free. No credit card. Codes
              don&apos;t expire.{" "}
              <Link href="/help" className="link-underline text-verdigris-bright">
                Do codes expire?
              </Link>
              {" "}
              Bring your existing menu webpage or public PDF link. Scanstone
              does not host your menu.
            </p>
          </div>
        </Container>
      </CinemaHero>

      <section aria-label="Try it" className="relative overflow-hidden py-20 sm:py-28">
        <div className="gridlines absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" aria-hidden="true" />
        <Container className="relative max-w-3xl">
          <HeroStage demoUrl={`${envClient.APP_URL}/demo`} />
        </Container>
      </section>

      <section id="table-cards" aria-labelledby="cards-h" className="scroll-mt-24 border-t border-line py-20 sm:py-28">
        <Container>
          <Reveal>
            <Fig>Free tool</Fig>
            <h2 id="cards-h" className="display mt-6 text-h2">Print table cards for your menu</h2>
            <p className="mt-5 max-w-2xl text-ink-soft">
              Paste your menu link, add table numbers if you want them, and
              print. Each card has the code, a plain &ldquo;Scan for our
              menu&rdquo;, the link written out for anyone who can&apos;t scan,
              and a line that a paper menu is there too. Free, no account, and
              nothing you type leaves your browser.
            </p>
          </Reveal>
          <div className="mt-12">
            <TableCardMaker />
          </div>
        </Container>
      </section>

      <DayCycle qr={<AssembleQR lite data="https://www.scanstone.ca/restaurant-menu-qr-code" label="" className="!rounded-md !p-[4%]" />} />

      <section aria-labelledby="steps-h" className="border-y border-line bg-paper-deep/40 py-24 sm:py-32">
        <Container>
          <Reveal>
            <Fig>Setup</Fig>
            <h2 id="steps-h" className="display mt-6 text-h2">From menu link to table card</h2>
          </Reveal>
          <div className="mt-14">
            <StackCards
              items={[
                { verdict: "Link.", q: "Link your menu", a: "Open your menu URL in a private browser window. It should load without asking guests to sign in. Use that URL as the destination for a new dynamic code." },
                { verdict: "Test.", q: "Test the printed version", a: "Download the PNG, print a sample at its intended size, and scan it on more than one phone. Keep a clear margin around the code and check it in your dining-room lighting." },
                { verdict: "Update.", q: "Update without reprinting", a: "When your menu moves to a new URL, edit the code’s destination in your dashboard. Use separate codes for tables and takeaway bags if you want to compare their scan counts." },
              ]}
            />
          </div>
        </Container>
      </section>

      <section aria-labelledby="print-h" className="py-24 sm:py-32">
        <Container className="grid items-start gap-14 lg:grid-cols-2">
          <Reveal>
            <Fig>Checklist</Fig>
            <h2 id="print-h" className="display mt-6 text-h2">Before you print the whole batch</h2>
            <ul className="mt-10 space-y-4">
              {[
                "Use dark marks on a light background and leave the code’s clear border intact.",
                "Check the menu on a phone over mobile data, not only your staff WiFi.",
                "Put “Scan for our menu” beside it, plus a readable menu URL for guests who cannot scan.",
                "Keep a printed menu available and avoid placing codes across folds or reflective surfaces.",
              ].map((t, k) => (
                <li key={t} className="flex gap-4 border-b border-line pb-4 text-ink-soft">
                  <span className="font-mono text-xs text-copper">0{k + 1}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 rounded-2xl border border-line bg-paper-deep/40 p-5">
              <p className="text-sm font-medium text-ink">Already have a menu QR code?</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Keep it if it works. Take ten seconds to scan it and read the
                address your phone shows. Your own website or PDF is fine. A QR
                company&apos;s short link means that company decides whether it
                keeps working, so check what happens when its trial or plan
                ends.{" "}
                <Link href="/blog/qr-code-stopped-working-how-to-fix" className="text-verdigris-deep underline underline-offset-2">
                  What to do if it already stopped
                </Link>
                .
              </p>
            </div>
            <p className="mt-6 text-sm text-ink-soft">
              Guests complaining about the QR menu? Here&apos;s{" "}
              <Link href="/blog/qr-code-menu-complaints" className="text-verdigris-deep underline underline-offset-2">
                why people hate QR code menus and how to fix each complaint
              </Link>
              .
            </p>
            <p className="mt-3 text-sm text-ink-soft">
              Still choosing a QR company? See{" "}
              <Link href="/blog/best-qr-code-generator-for-restaurants" className="text-verdigris-deep underline underline-offset-2">
                10 restaurant QR generators compared on what happens when you stop paying
              </Link>
              .
            </p>
            <p className="mt-3 text-sm text-ink-soft">
              Need a guest network code too? Use the{" "}
              <Link href="/wifi-qr-code-generator" className="text-verdigris-deep underline underline-offset-2">
                free WiFi QR generator
              </Link>
              .
            </p>
          </Reveal>
          <Reveal delay={100}>
            <Eyebrow>What if you stop paying?</Eyebrow>
            <div className="mt-5">
              <TrialSim />
            </div>
          </Reveal>
        </Container>
      </section>

      <section aria-labelledby="menu-faq" data-nav="dark" className="night-portal relative overflow-hidden bg-night py-24 text-paper sm:py-32">
        <div className="aurora pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <Container className="relative grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-copper-bright">FAQ</p>
            <h2 id="menu-faq" className="display mt-6 text-h2">Restaurant menu QR codes, explained</h2>
            <p className="mt-6 text-paper/80">
              Start free, then upgrade if you need more codes, full scan
              history, or CSV export.{" "}
              <Link href="/pricing" className="text-verdigris-bright underline underline-offset-2">Compare plans</Link>{" "}
              or{" "}
              <Link href="/demo" className="text-verdigris-bright underline underline-offset-2">explore the live demo</Link>.
            </p>
          </div>
          <Faq items={questions} allOpen tone="night" />
        </Container>
      </section>

      <div className="pt-24 sm:pt-32">
        <CtaBand
          title="Your next menu change shouldn't mean a reprint."
          body="Make one free menu code, put it on every table, and point it wherever you like."
          primary={{ href: "/signup", label: "Create a free menu code" }}
          secondary={{ href: "/demo", label: "See the live demo" }}
        />
      </div>
    </main>
  );
}
