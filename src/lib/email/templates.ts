import { PLANS, PRICING } from "@/lib/plans";
import { LAUNCH_FIRST_YEAR_USD, launchOfferTerms } from "@/lib/launch-offer";

/**
 * Plain, short product emails. Facts come from plans.ts so the copy cannot
 * drift from what the product actually does.
 */

export type EmailKind = "plan_limit_8" | "plan_limit_10" | "first_scan";

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

const FREE = PLANS.free.maxCodes;
const PRO = PLANS.pro.maxCodes;
const SUPPORT_LINE = "Questions? Just reply to this email.";
const OPT_OUT_LINE =
  "If you would rather not get emails like this, reply and say so and we will stop.";

/** Sender identity and mailing address, required on every commercial email under CASL. */
const SENDER_LINE =
  "Scanstone, Collider, 15 Innovation Blvd #230, Saskatoon, SK, Canada";

/**
 * Optional extras the sender supplies per recipient. `offerUrl` adds the launch
 * offer; `unsubscribeUrl` adds the one-click way to stop offers. The offer is
 * only ever shown together with an unsubscribe link.
 */
export interface EmailExtras {
  offerUrl?: string;
  unsubscribeUrl?: string;
}

function offerBlocks(extras: EmailExtras | undefined): Block[] {
  if (!extras?.offerUrl || !extras.unsubscribeUrl) return [];
  return [
    { p: `A launch offer for your account: ${launchOfferTerms()}` },
    {
      link: {
        label: `Pro yearly for $${LAUNCH_FIRST_YEAR_USD} USD the first year`,
        url: extras.offerUrl,
      },
    },
  ];
}

function footerBlocks(extras: EmailExtras | undefined): Block[] {
  const optOut: Block[] =
    extras?.offerUrl && extras.unsubscribeUrl
      ? [
          {
            link: {
              label: "Stop offers like this (alerts about your codes will still arrive)",
              url: extras.unsubscribeUrl,
            },
          },
          { p: OPT_OUT_LINE },
        ]
      : [{ p: OPT_OUT_LINE }];
  return [{ p: SUPPORT_LINE }, ...optOut, { p: "Scanstone" }, { p: SENDER_LINE }];
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type Block =
  | { p: string }
  | { link: { label: string; url: string } }
  | { list: string[] };

function render(subject: string, blocks: Block[]): RenderedEmail {
  const text = blocks
    .map((b) => {
      if ("p" in b) return b.p;
      if ("list" in b) return b.list.map((i) => `- ${i}`).join("\n");
      return `${b.link.label}: ${b.link.url}`;
    })
    .join("\n\n");

  const html = blocks
    .map((b) => {
      if ("p" in b) return `<p style="margin:0 0 16px">${escapeHtml(b.p)}</p>`;
      if ("list" in b) {
        return `<ul style="margin:0 0 16px;padding-left:20px">${b.list
          .map((i) => `<li style="margin:0 0 4px">${escapeHtml(i)}</li>`)
          .join("")}</ul>`;
      }
      const { label, url } = b.link;
      return `<p style="margin:0 0 8px">${escapeHtml(label)}: <a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>`;
    })
    .join("");

  return {
    subject,
    text: `${text}\n`,
    html: `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;max-width:560px">${html}</div>`,
  };
}

const proFacts = (): string =>
  `Pro is ${PRICING.monthly.label} or ${PRICING.yearly.label} and covers up to ${PRO} codes and short links, full scan history and CSV export.`;

export function planLimit8Email(input: { appUrl: string } & EmailExtras): RenderedEmail {
  const left = FREE - 8;
  return render(`You've used 8 of your ${FREE} free codes`, [
    { p: "Hi," },
    {
      p: `Quick heads-up: you have used 8 of the ${FREE} free codes and short links on your Scanstone account, so ${left} are left.`,
    },
    {
      p: `Nothing changes when you reach ${FREE}. Every code and link you have made keeps working and never expires. You just can't make another until you delete one or move to Pro.`,
    },
    {
      p: `If you think you will need more room, ${proFacts()} Free keeps 1 year of scan history and SVG downloads.`,
    },
    { link: { label: "Your codes", url: `${input.appUrl}/dashboard` } },
    { link: { label: "Plans", url: `${input.appUrl}/pricing` } },
    ...offerBlocks(input),
    ...footerBlocks(input),
  ]);
}

export function planLimit10Email(input: { appUrl: string } & EmailExtras): RenderedEmail {
  return render(`You've used all ${FREE} free codes`, [
    { p: "Hi," },
    {
      p: `You have now used all ${FREE} free codes and short links on your Scanstone account.`,
    },
    {
      p: `Everything you have made keeps working and never expires, and you can still change where each one points. To make another, delete one you no longer need, or move to Pro.`,
    },
    { p: proFacts() },
    { link: { label: "Upgrade to Pro", url: `${input.appUrl}/pricing` } },
    { link: { label: "Your codes", url: `${input.appUrl}/dashboard` } },
    ...offerBlocks(input),
    ...footerBlocks(input),
  ]);
}

export function firstScanEmail(input: EmailExtras & {
  appUrl: string;
  codeId: string;
  codeName: string;
  shortUrl: string;
}): RenderedEmail {
  return render("Your first scan just came in", [
    { p: "Hi," },
    {
      p: `Someone just scanned or clicked "${input.codeName}" (${input.shortUrl}). It is the first scan on your Scanstone account, so it is working.`,
    },
    {
      p: "On the code's page you can see when scans happen and the country and device type they came from. We never collect anything personal about the person scanning.",
    },
    {
      link: {
        label: "See the scan",
        url: `${input.appUrl}/dashboard/codes/${input.codeId}`,
      },
    },
    { p: "This is the only scan alert we send. We won't email you for every scan." },
    ...offerBlocks(input),
    ...footerBlocks(input),
  ]);
}
