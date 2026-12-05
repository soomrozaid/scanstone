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
