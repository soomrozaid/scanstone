import type { Metadata } from "next";
import Link from "next/link";
import { ToolPage } from "@/components/site/ToolPage";
import { StaticGenerator } from "@/components/free-tool/StaticGenerator";
import { OfferBox } from "@/components/site/OfferBox";
import { prefillDestinationUrl } from "@/lib/prefill-url";
import { PLANS, PRICING } from "@/lib/plans";

const title = "QR Code Generator With No Subscription: Free, No Trial, No Card";
const description =
  "Make QR codes with no subscription, no trial and no card. Static codes are free forever, 10 editable codes are free, and nothing switches off if you never pay.";
const path = "/qr-code-generator-no-subscription";
const FREE = PLANS.free.maxCodes;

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

const FAQS = [
  {
    q: "Is there a QR code generator with no subscription?",
    a: "Yes. The generator on this page makes static QR codes with no account, no trial, no card and no watermark. Your link is stored in the pattern, so there is nothing to subscribe to and nothing that can be switched off.",
  },
  {
    q: "Why do so many QR code sites end up charging a subscription?",
    a: "Many sell dynamic codes, which send each scan through the company's short link. Some give you a cheap or free trial, then renew it as a monthly or yearly plan, and switch the code off if you stop paying. Static codes don't work that way.",
  },
  {
    q: "Can I get an editable QR code without a subscription?",
    a: `Yes. A free Scanstone account includes ${FREE} editable (dynamic) codes or short links, with no card and no trial.`,
  },
  {
    q: "What if I do subscribe and then cancel?",
    a: `Pro is ${PRICING.monthly.label} or ${PRICING.yearly.label} for ${PLANS.pro.maxCodes} codes and branding extras. If you cancel, every code you made keeps redirecting; you only lose the Pro extras. That is in section 2 of our terms. You can ask for a full refund within 14 days of a Pro charge.`,
  },
  {
    q: "Is it free for business use?",
    a: "Yes. Static codes made here are free for commercial use, with no scan limit and no watermark. Download them as a 2048px PNG or a vector SVG for print.",
  },
];

function JsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

export default async function NoSubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialUrl = prefillDestinationUrl(params.url) ?? "";
  return (
    <>
      <JsonLd />
      <ToolPage
        current={path}
        eyebrow="No subscription · no trial · no card"
        title="A QR code generator with no subscription."
        accent="Nothing to cancel."
        lead={
          <>
            Paste a link and download your code. No account, no trial that
            turns into a monthly charge, and nothing we could switch off later.
            Need to edit it after printing? {FREE} editable codes are free, and{" "}
            <Link href="/terms#covenant" className="underline">
              our terms
            </Link>{" "}
            say they keep redirecting even if you never pay.
          </>
        }
        tool={<StaticGenerator initialMode="url" initialUrl={initialUrl} />}
        offer={
          <OfferBox
            source="no-subscription"
            heading="Editable codes, still no subscription"
            intro={`Start with ${FREE} editable codes free, no card. Only subscribe if you want ${PLANS.pro.maxCodes} codes and branding, and cancel any time without losing a code.`}
          />
        }
        faqs={FAQS}
        related={
          <>
            Caught by a trial already? See{" "}
            <Link href="/blog/qr-code-1-dollar-trial-subscription" className="underline">
              the $1 QR code trial
            </Link>
            ,{" "}
            <Link href="/blog/myqrcode-com-charge" className="underline">
              MYQRCODE.COM charges
            </Link>{" "}
            and{" "}
            <Link href="/blog/qr-code-creator-charged-133" className="underline">
              the $133.20 QR Code Creator charge
            </Link>
            . Want one that never expires? Use the{" "}
            <Link href="/qr-code-that-never-expires" className="underline">
              never-expires generator
            </Link>
            .
          </>
        }
      />
    </>
  );
}
