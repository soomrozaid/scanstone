import type { Metadata } from "next";
import Link from "next/link";
import { DarkHero } from "@/components/cinema/DarkHero";
import { Container } from "@/components/site/primitives";
import { CtaBand } from "@/components/site/CtaBand";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { HelpSearch } from "@/components/site/HelpSearch";

export const metadata: Metadata = {
  title: "Help and FAQ",
  description:
    "Find answers about Scanstone QR codes and short links: whether codes expire, how to make one, pricing, and how to get in touch.",
  alternates: { canonical: "/help" },
};

const TOPICS = [
  {
    q: "Do Scanstone QR codes expire?",
    a: "Static codes never expire, because the link lives in the pattern itself. Dynamic codes and short links keep redirecting even if you cancel, downgrade, or hit a plan limit. They only stop if you delete the code or your account, or if the destination website itself goes down.",
    href: "/terms#covenant",
  },
  {
    q: "How do I make a QR code?",
    a: "Paste a link at the top of the homepage. The code appears as you type. You can download a PNG or SVG with no account. To change the destination after you print it, save it as an editable code with a free account.",
    href: "/#qr",
  },
  {
    q: "How do I make a short link?",
    a: "Use the URL shortener at scanstone.ca/url-shortener, or the Short link tab on the homepage. You can make one without an account after you accept a notice, but a free account is how we keep our promise that it never expires, and it lets you edit where the link points and see clicks. You get 10 free codes or short links in total, and no credit card.",
    href: "/url-shortener",
  },
  {
    q: "What does Pro cost, and does it renew by itself?",
    a: "Pro is $9 USD a month or $79 USD a year. It renews automatically until you cancel from the billing portal. Cancelling never turns off existing redirects.",
    href: "/pricing",
  },
  {
    q: "How long is scan history kept?",
    a: "The free plan shows the last year of scans and clicks. Pro keeps your full history and can export it as CSV. Every scan is still recorded on the free plan, so upgrading later unlocks the rest.",
    href: "/pricing",
  },
  {
    q: "Can I get a refund?",
    a: "Yes, if you ask within 14 days of a monthly, yearly, or one-time charge. Email hello@scanstone.ca and we will refund it in full to the same payment method. It usually shows up in 5 to 10 business days.",
    href: "/pricing",
  },
  {
    q: "A QR code I already printed stopped working. What now?",
    a: "Scan it and look at the link before you tap it. If it is a generator's own address, they may have switched the redirect off. We wrote a short guide that matches what you see to the likely cause.",
    href: "/blog/qr-code-stopped-working-how-to-fix",
  },
  {
    q: "What do other QR companies do if I cancel?",
    a: "It depends on the company. Some turn dynamic codes off when a trial or plan ends. We compared 11 of them, side by side, including what Scanstone does.",
    href: "/blog/what-happens-to-qr-codes-when-you-cancel",
  },
  {
    q: "Can ChatGPT, Claude or Grok make a Scanstone QR code?",
    a: "Yes. Add the Scanstone connector (https://www.scanstone.ca/api/mcp) to Claude, ChatGPT, Grok, Gemini or Cursor, then ask for a QR code or short link. It works without an account, and a claim link lets you save the codes to a free account later. Setup steps for each assistant are on the For AI assistants page.",
    href: "/ai",
  },
  {
    q: "How do I get in touch?",
    a: "Email hello@scanstone.ca. A person reads it.",
    href: "mailto:hello@scanstone.ca",
  },
];

export default function HelpPage() {
  return (
    <main id="main" tabIndex={-1}>
      <DarkHero glow="70% 30%">
        <Container className="pb-28 pt-16 sm:pt-24">
          <Breadcrumbs items={[{ label: "Help" }]} tone="night" />
          <h1 className="display mt-6 text-[clamp(3rem,8vw,7rem)] leading-[0.92] tracking-[-0.03em]">
            Help
          </h1>
          <p className="mt-5 max-w-xl text-lead text-paper/80">
            Short answers to the things people ask before they print a code.
            For anything else, write to{" "}
            <a
              href="mailto:hello@scanstone.ca"
              className="text-verdigris-bright underline underline-offset-4"
            >
              hello@scanstone.ca
            </a>
            .
          </p>
        </Container>
      </DarkHero>
      <Container className="relative -mt-16 pb-24">
        <HelpSearch topics={TOPICS} />
        <p className="mt-10 text-sm text-ink-soft">
          You can also browse the{" "}
          <Link href="/blog" className="text-verdigris-deep underline underline-offset-4">
            blog
          </Link>{" "}
          or read the{" "}
          <Link href="/terms#covenant" className="text-verdigris-deep underline underline-offset-4">
            redirect promise in our terms
          </Link>
          .
        </p>
      </Container>
      <CtaBand
        title="Ready to make a code?"
        body="The homepage tool is free to try. Static codes need no account."
        primary={{ href: "/#qr", label: "Create a QR code" }}
        secondary={{ href: "/url-shortener", label: "Create a short link" }}
      />
    </main>
  );
}
