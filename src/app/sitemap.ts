import type { MetadataRoute } from "next";
import { envClient } from "@/config/env.client";
import { docsIn } from "@/lib/content";

/**
 * Last material change to each core page, as a YYYY-MM-DD calendar date.
 *
 * Taken from git history of the page file and the content unique to that
 * page (for example HomeTool on the homepage, ToolPage and StaticGenerator
 * on the generator pages, PlanCards on pricing, TableCardMaker on the
 * restaurant page). Blog posts keep using their registry `updated` or
 * `date`. The blog index uses the later of its own date and the newest
 * post. Update the date when you change that page. Do not use the current
 * time. The lastmod value must stay stable across requests and deploys until the
 * page actually changes.
 */
const CORE_LASTMOD = {
  "/": "2026-11-30",
  "/restaurant-menu-qr-code": "2026-11-28",
  "/qr-code-generator": "2026-12-05",
  "/wifi-qr-code-generator": "2026-11-28",
  "/vcard-qr-code-generator": "2026-11-28",
  "/pricing": "2026-11-28",
  "/blog": "2026-11-28",
  "/help": "2026-11-30",
  "/ai": "2026-11-28",
  "/demo": "2026-11-28",
  "/url-shortener": "2026-11-30",
  "/dynamic-qr-code-generator": "2026-12-02",
  "/qr-code-that-never-expires": "2026-12-05",
  "/qr-code-generator-no-subscription": "2026-12-05",
  "/about": "2026-11-28",
  "/privacy": "2026-11-28",
  "/terms": "2026-11-25",
} as const;

/** Static Labs pages (public/labs). Update the date only when a page changes. */
const LABS_PATHS = [
  "/labs/clipmath/best-length-for-clipping-shorts",
  "/labs/clipmath/best-time-to-post-clipping-shorts",
  "/labs/clipmath/clipping-cpm-calculator",
  "/labs/clipmath/content-rewards-clip-rejected-disclosure",
  "/labs/clipmath/how-many-clips-per-day",
  "/labs/clipmath",
  "/labs/clipmath/tiktok-clipping-us-uk-views-new-account",
  "/labs/clipmath/which-clip-formats-get-views",
  "/labs/clipmath/why-clipping-shorts-get-no-views",
  "/labs/gig-ledger-ca/delivery-driver-gst-hst-canada",
  "/labs/gig-ledger-ca/do-rideshare-drivers-need-gst-hst-registration",
  "/labs/gig-ledger-ca/driver-vehicle-business-use-percentage-calculator",
  "/labs/gig-ledger-ca/gst-hst-in-uber-fare-calculator",
  "/labs/gig-ledger-ca",
  "/labs/gig-ledger-ca/ontario-rideshare-driver-hst",
  "/labs/gig-ledger-ca/rideshare-delivery-driver-t2125-expense-categories",
  "/labs/gig-ledger-ca/saskatchewan-rideshare-driver-gst-and-rules",
  "/labs/gig-ledger-ca/self-employed-driver-vehicle-expenses-canada",
  "/labs/gig-ledger-ca/should-i-register-for-gst-hst-gig-driver",
] as const;
const LABS_LASTMOD = "2026-12-05";

function lastModified(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00Z`);
}

function blogIndexLastmod(): string {
  let latest: string = CORE_LASTMOD["/blog"];
  for (const doc of docsIn("blog")) {
    const iso = doc.updated ?? doc.date;
    if (iso > latest) latest = iso;
  }
  return latest;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const base = envClient.APP_URL.replace(/\/$/, "");

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${base}/`,
      lastModified: lastModified(CORE_LASTMOD["/"]),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${base}/restaurant-menu-qr-code`,
      lastModified: lastModified(CORE_LASTMOD["/restaurant-menu-qr-code"]),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/qr-code-generator`,
      lastModified: lastModified(CORE_LASTMOD["/qr-code-generator"]),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${base}/wifi-qr-code-generator`,
      lastModified: lastModified(CORE_LASTMOD["/wifi-qr-code-generator"]),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/vcard-qr-code-generator`,
      lastModified: lastModified(CORE_LASTMOD["/vcard-qr-code-generator"]),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/dynamic-qr-code-generator`,
      lastModified: lastModified(CORE_LASTMOD["/dynamic-qr-code-generator"]),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/qr-code-that-never-expires`,
      lastModified: lastModified(CORE_LASTMOD["/qr-code-that-never-expires"]),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/qr-code-generator-no-subscription`,
      lastModified: lastModified(
        CORE_LASTMOD["/qr-code-generator-no-subscription"],
      ),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/url-shortener`,
      lastModified: lastModified(CORE_LASTMOD["/url-shortener"]),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/pricing`,
      lastModified: lastModified(CORE_LASTMOD["/pricing"]),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${base}/blog`,
      lastModified: lastModified(blogIndexLastmod()),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${base}/help`,
      lastModified: lastModified(CORE_LASTMOD["/help"]),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/ai`,
      lastModified: lastModified(CORE_LASTMOD["/ai"]),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${base}/demo`,
      lastModified: lastModified(CORE_LASTMOD["/demo"]),
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${base}/about`,
      lastModified: lastModified(CORE_LASTMOD["/about"]),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${base}/privacy`,
      lastModified: lastModified(CORE_LASTMOD["/privacy"]),
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${base}/terms`,
      lastModified: lastModified(CORE_LASTMOD["/terms"]),
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];

  const blogPosts: MetadataRoute.Sitemap = docsIn("blog").map((doc) => ({
    url: `${base}/blog/${doc.slug}`,
    lastModified: lastModified(doc.updated ?? doc.date),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const labsPages: MetadataRoute.Sitemap = LABS_PATHS.map((path) => ({
    url: `${base}${path}`,
    lastModified: lastModified(LABS_LASTMOD),
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  return [...staticPages, ...blogPosts, ...labsPages];
}
