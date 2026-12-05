import type { Metadata } from "next";
import Link from "next/link";
import { ToolPage } from "@/components/site/ToolPage";
import { StaticGenerator } from "@/components/free-tool/StaticGenerator";
import { prefillDestinationUrl } from "@/lib/prefill-url";
import { OfferBox } from "@/components/site/OfferBox";

export const metadata: Metadata = {
  title: {
    absolute: "Free QR Code Generator: No Sign-up, No Expiry, PNG and SVG",
  },
  description:
    "Free QR code generator for links, WiFi, contacts and text. No sign-up, no trial, no watermark, no scan limit, and the code never expires. PNG or vector SVG for print.",
  alternates: { canonical: "/qr-code-generator" },
};

const FAQS = [
  {
    q: "Is this a permanent QR code generator?",
    a: "Yes. Every code made on this page is static, which means your link or text is written into the pattern itself. Nothing passes through Scanstone when someone scans it, so there is no expiry date, no subscription and nothing we could turn off. It keeps working as long as the page or details it holds are still valid.",
  },
  {
    q: "Is this QR code generator really free?",
    a: "Yes. Static QR codes made here are free without an account, watermark, scan limit, or expiration, including for commercial use. The code contains your content directly, so there is nothing we could switch off later.",
  },
  {
    q: "Will my QR code expire?",
    a: "No. A static QR code encodes your link or text into the pattern itself. It works for as long as QR codes exist. If a generator's 'free' code stopped working after two weeks, you were given a trial of a dynamic code, which is a different product.",
  },
  {
    q: "What's the catch?",
    a: "None on static codes. We make money on dynamic codes, the ones whose destination you can edit after printing, with scan statistics. If you don't need that, use this page free, forever.",
  },
  {
    q: "PNG or SVG: which should I download?",
    a: "PNG (2048px) is fine for most uses up to poster size. SVG is a vector: infinitely sharp, preferred by print shops, and editable in Illustrator, Figma, or Inkscape. Both are free here.",
  },
  {
    q: "Can I change where the code points after printing?",
    a: "Not with a static code. The destination is carved into the pattern. If you need to re-point a printed code later, create a free Scanstone account and use a dynamic code instead: 10 are included free, and their redirects never expire either.",
  },
];

function JsonLd() {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Scanstone Free QR Code Generator",
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      description:
        "Free permanent QR code generator: static codes that never expire, with no sign-up and no watermark. Download PNG or SVG.",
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
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

export default async function FreeQRGeneratorPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string | string[]; type?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialUrl = prefillDestinationUrl(params.url) ?? "";
  return (
    <>
      <JsonLd />
      <ToolPage
        current="/qr-code-generator"
        eyebrow="Free tool · no sign-up"
        title="Free permanent QR code generator."
        accent="It never expires."
        lead={
          <>
            Make a QR code for a link, WiFi network, contact card, text,
            email, SMS or phone number.
            Download it as PNG or vector SVG. No account, no watermark, no
            14-day surprise: static codes are permanent by design, because the
            content lives inside the pattern itself.
          </>
        }
        tool={<StaticGenerator initialMode="url" initialUrl={initialUrl} syncTypeParam />}
        faqs={FAQS}
        offer={
          <OfferBox
            source="qr-code-generator"
            heading="Need to change it after printing?"
            intro="The code above is static and free forever, but its link can't be changed. For menus, flyers and packaging, an editable code lets you change where it goes later. Ours keep redirecting even if you never pay."
          />
        }
        related={
          <>
                Need WiFi or contact codes specifically? Use the dedicated{" "}
                <Link href="/wifi-qr-code-generator" className="text-verdigris-deep underline">
                  WiFi QR generator
                </Link>{" "}
                or{" "}
                <Link href="/vcard-qr-code-generator" className="text-verdigris-deep underline">
                  vCard QR generator
                </Link>
                . The WiFi one also prints a{" "}
                <Link href="/wifi-qr-code-generator#wifi-sign" className="text-verdigris-deep underline">
                  scan-to-join sign
                </Link>{" "}
                with the password written out. Not sure which kind of code you need? Read{" "}
                <Link href="/blog/permanent-qr-code" className="text-verdigris-deep underline">
                  what makes a QR code permanent
                </Link>
                , or see how to get a{" "}
                <Link href="/qr-code-that-never-expires" className="text-verdigris-deep underline">
                  QR code that never expires
                </Link>
                . Need to change the link after printing? Make a{" "}
                <Link href="/dynamic-qr-code-generator" className="text-verdigris-deep underline">
                  free dynamic QR code
                </Link>{" "}
                instead.
              </>
        }
      />
    </>
  );
}
