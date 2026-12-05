import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticlePage } from "@/components/content/ArticlePage";
import { OfferBox } from "@/components/site/OfferBox";
import { docsIn, findDoc, readDocBody } from "@/lib/content";

export const dynamicParams = false;

/** Articles read by people whose code was switched off or shows an ad. */
const OFFERS: Record<string, { heading: string; intro: string }> = {
  "qr-code-creator-charged-133": {
    heading: "Replacing your QR Code Creator code?",
    intro:
      "Make the new one somewhere that can't hold it hostage. Static codes are free with no account. Editable Scanstone codes keep redirecting if you cancel, downgrade or never pay, and that is written into our terms.",
  },
  "bitly-qr-code-ad-preview-page": {
    heading: "Want a QR code and short link with no ad page?",
    intro:
      "Scanstone never puts a preview or ad page in front of your link, on any plan. Static codes are free with no account, and editable codes keep redirecting even if you never pay.",
  },
  "myqrcode-com-charge": {
    heading: "Replacing a My QR Code code?",
    intro:
      "Make the new one somewhere with no trial and no surprise renewal. Static codes are free with no account. Editable Scanstone codes need no card, and they keep redirecting if you cancel or never pay.",
  },
  "qr-tiger-qr-code-stopped-working": {
    heading: "Need a replacement with no scan limit?",
    intro:
      "Scanstone has no scan limit on any plan and shows nothing before your page. Static codes are free with no account, and editable codes keep redirecting even if you never pay.",
  },
  "edit-qr-code-after-printing": {
    heading: "Make a code you can edit after printing",
    intro:
      "A free Scanstone account includes 10 editable codes or short links, with no card and no trial. Change where they go any time, and they keep redirecting even if you never pay.",
  },
  "permanent-qr-code": {
    heading: "Want it permanent and editable?",
    intro:
      "Static codes are free with no account and can't be switched off. If the link might change, a free Scanstone account adds 10 editable codes whose redirects keep working even if you never pay.",
  },
  "what-happens-to-qr-codes-when-you-cancel": {
    heading: "Codes that keep working after you cancel",
    intro:
      "Scanstone's terms say cancelling, downgrading or never paying doesn't switch off a redirect. Start with 10 free editable codes, no card and no trial.",
  },
  "qr-code-1-dollar-trial-subscription": {
    heading: "No trial, no card, no renewal",
    intro:
      "Static codes are free with no account. Editable Scanstone codes need no card, and they keep redirecting even if you never pay. Pro is only for people who want more than 10 or their logo in the code.",
  },
  "qr-code-subscription-trap": {
    heading: "Print a code that can't be held hostage",
    intro:
      "Static codes are free with no account. Editable Scanstone codes keep redirecting if you cancel, downgrade or never pay, and that is written into our terms.",
  },
  "qr-code-stopped-working-how-to-fix": {
    heading: "Replace it with one that won't stop",
    intro:
      "Static codes are free with no account. Editable Scanstone codes keep redirecting if you cancel, downgrade or never pay, with no scan limit and no ad page.",
  },
  "is-qr-code-creator-a-scam": {
    heading: "Replacing a QR Code Creator code?",
    intro:
      "Make the new one somewhere with no trial and no surprise annual charge. Static codes are free with no account. Editable Scanstone codes need no card, and they keep redirecting if you cancel or never pay.",
  },
  "wifi-qr-code-for-guests": {
    heading: "Make a free WiFi sign, then add a code you can edit",
    intro:
      "The WiFi code is free with no account. For a menu or house guide on the same card, a free Scanstone account adds 10 editable codes that keep redirecting even if you never pay.",
  },
  "qr-code-on-business-card": {
    heading: "A business card code you can change later",
    intro:
      "Point an editable Scanstone code at your site or a page of yours, and your printed cards keep working when your details change. Free accounts get 10, no card and no trial.",
  },
};

export function generateStaticParams() {
  return docsIn("blog").map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = findDoc("blog", slug);
  if (!doc) return {};
  const path = `/blog/${doc.slug}`;
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      url: path,
      title: doc.title,
      description: doc.description,
      publishedTime: doc.date,
      modifiedTime: doc.updated ?? doc.date,
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Scanstone" }],
    },
  };
}

export default async function BlogArticleRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = findDoc("blog", slug);
  if (!doc) notFound();
  const body = await readDocBody("blog", slug);
  const offer = OFFERS[slug];
  return (
    <ArticlePage
      doc={doc}
      body={body}
      offer={offer ? <OfferBox source={slug} heading={offer.heading} intro={offer.intro} /> : undefined}
    />
  );
}
