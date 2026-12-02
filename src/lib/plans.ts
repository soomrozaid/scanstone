export type PlanId = "free" | "pro";

export interface PlanLimits {
  /** Max simultaneously active dynamic codes. */
  maxCodes: number;
  /** Days of scan history shown in analytics. Infinity = full history. */
  historyDays: number;
  /** SVG/vector download for dynamic codes. Free on every plan since Nov 18, 2026. */
  svgDownload: boolean;
  /** CSV export of scan data. */
  csvExport: boolean;
  /** Frames, captions, independent eye styles, center logo, and PDF download. */
  brandedCodes: boolean;
  /** Choose a custom scst.one ending on create. Existing endings keep redirecting on every plan. */
  customSlugs: boolean;
}

/**
 * Single source of truth for entitlements. Enforced server-side only.
 * THE COVENANT: redirects are never plan-gated. Nothing in this file may be
 * used to decide whether /r/[slug] resolves.
 */
export const PLANS: Record<PlanId, PlanLimits> = {
  free: { maxCodes: 10, historyDays: 365, svgDownload: true, csvExport: false, brandedCodes: false, customSlugs: false },
  pro: {
    maxCodes: 500,
    historyDays: Infinity,
    svgDownload: true,
    csvExport: true,
    brandedCodes: true,
    customSlugs: true,
  },
};

export const PRICING = {
  currency: "USD",
  monthly: { amount: 9, label: "$9 USD/month" },
  yearly: { amount: 79, label: "$79 USD/year", note: "about 2 months free" },
} as const;

/**
 * One-time "Forever code" test: $15 USD buys one extra editable code slot,
 * up to 3 per account. Selling it is off unless STRIPE_FOREVER_CODE_PRICE_ID is set.
 */
export const FOREVER_CODE = {
  amount: 15,
  currency: "USD",
  label: "$15 USD",
  maxPerAccount: 3,
} as const;

/** SoftwareApplication + Offer JSON-LD for marketing pages. Prices are USD. */
export function pricingSoftwareJsonLd(url: string) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Scanstone",
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Web",
    url,
    offers: [
      { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
      {
        "@type": "Offer",
        name: "Pro monthly",
        price: String(PRICING.monthly.amount),
        priceCurrency: PRICING.currency,
      },
      {
        "@type": "Offer",
        name: "Pro yearly",
        price: String(PRICING.yearly.amount),
        priceCurrency: PRICING.currency,
      },
    ],
  };
}

/**
 * Entitlements for a plan. Free accounts can add up to FOREVER_CODE.maxPerAccount
 * one-time "Forever code" slots on top of the free cap; Pro already has 500, so
 * extra slots are ignored there.
 */
export function limitsFor(
  plan: string | null | undefined,
  extraSlots: number | null | undefined = 0,
): PlanLimits {
  if (plan === "pro") return PLANS.pro;
  const extra = Math.min(
    Math.max(Math.trunc(Number(extraSlots) || 0), 0),
    FOREVER_CODE.maxPerAccount,
  );
  const free = PLANS.free;
  return extra === 0 ? free : { ...free, maxCodes: free.maxCodes + extra };
}

/** Trailing days shown in charts when history is unlimited (Pro). */
export const FULL_HISTORY_CHART_DAYS = 365;

/** Finite day window for queries and charts. Pro (Infinity) has no query cutoff. */
export function visibleHistoryDays(historyDays: number): number {
  return Number.isFinite(historyDays) ? historyDays : FULL_HISTORY_CHART_DAYS;
}
