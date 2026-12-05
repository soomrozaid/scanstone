import type { Metadata } from "next";
import Link from "next/link";
import { ToolPage } from "@/components/site/ToolPage";
import { StaticGenerator } from "@/components/free-tool/StaticGenerator";
import { OfferBox } from "@/components/site/OfferBox";
import { prefillDestinationUrl } from "@/lib/prefill-url";
import { PLANS, PRICING } from "@/lib/plans";

const title = "QR Code That Never Expires: Free, No Trial, No Sign-up";
const description =
  "Make a free QR code that never expires. Static codes need no account and can't be switched off. Editable codes that keep working even if you stop paying.";
const path = "/qr-code-that-never-expires";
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
    q: "Do free QR codes expire?",
    a: "A static QR code never expires. Your link is written into the pattern itself, so there is nothing for a company to switch off. What expires is a dynamic code from a service that turns it off when a free trial ends, when you stop paying or when you pass a scan limit. Many 'free' generators hand out dynamic codes, which is why some codes stop working after 7 or 14 days.",
  },
  {
    q: "How do I make a QR code that never expires?",
    a: "Paste your link in the generator on this page and download the PNG or SVG. That is a static code: free, no account, no watermark and no scan limit. It keeps working for as long as the page it points to stays online.",
  },
  {
    q: "Is there a free lifetime QR code that I can still edit?",
    a: `Yes. A free Scanstone account includes ${FREE} editable (dynamic) codes or short links, with no card and no trial. You can change where they point at any time, and our terms say a redirect is not switched off if you cancel, downgrade, stop paying or reach a limit.`,
  },
  {
    q: "Why did my free QR code stop working?",
    a: "Scan it and read the address your phone shows. If it is a short link on a QR company's domain, the company has probably switched it off after a trial or because a plan lapsed. Only that company can turn it back on. If the address is your own website, the page has moved or the domain expired. A static code made here, or an editable Scanstone code, avoids the first problem.",
  },
  {
    q: "What could still stop a code that never expires?",
    a: "The page it points to. If your website moves or your domain lapses, the code opens an error page. With an editable Scanstone code you can point it at the new address without reprinting. A Scanstone redirect only ends if you delete it or your account, if it is used for malware, phishing or deceptive redirects, or if Scanstone shuts down for good, and in that case we email you at least 90 days ahead.",
  },
  {
    q: "What does it cost if I need more?",
    a: `Static codes are free and unlimited. Editable codes: ${FREE} free, then Pro is ${PRICING.monthly.label} or ${PRICING.yearly.label} for ${PLANS.pro.maxCodes}. If you cancel Pro, every code you made keeps redirecting.`,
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

export default async function NeverExpiresPage({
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
        eyebrow="Free · no trial · no sign-up"
        title="A QR code that never expires."
        accent="Free, for good."
        lead={
          <>
            The code you make below is static: your link lives inside the
            pattern, so no company can switch it off after a trial. Need to
            change the link later? Our editable codes keep redirecting even if
            you never pay. That promise is in{" "}
            <Link href="/terms#covenant" className="underline">
              our terms
            </Link>
            .
          </>
        }
        tool={<StaticGenerator initialMode="url" initialUrl={initialUrl} />}
        offer={
          <OfferBox
            source="never-expires"
            heading="Editable, and still never expires"
            intro={`Static codes can't be edited. If the link might change, make an editable code instead. ${FREE} are free with no card, and cancelling or never paying doesn't switch them off.`}
          />
        }
        faqs={FAQS}
        related={
          <>
            Read{" "}
            <Link href="/blog/permanent-qr-code" className="underline">
              how to make a permanent QR code
            </Link>
            ,{" "}
            <Link href="/blog/qr-code-subscription-trap" className="underline">
              why some QR codes stop working after a free trial
            </Link>{" "}
            and{" "}
            <Link href="/blog/qr-code-stopped-working-how-to-fix" className="underline">
              how to fix one that already stopped
            </Link>
            . Need to edit after printing? Use the{" "}
            <Link href="/dynamic-qr-code-generator" className="underline">
              free dynamic QR code generator
            </Link>
            .
          </>
        }
      />
    </>
  );
}
