import { envClient } from "@/config/env.client";

function appBase(): string {
  return envClient.APP_URL.replace(/\/+$/, "");
}

export function claimUrl(token: string): string {
  return `${appBase()}/claim/${token}`;
}

export function qrImageUrl(
  slug: string,
  format: "png" | "svg",
  design: { fg?: string; bg?: string } = {},
): string {
  const params = new URLSearchParams();
  if (design.fg && design.fg.toLowerCase() !== "#1c1917") params.set("fg", design.fg.slice(1));
  if (design.bg && design.bg.toLowerCase() !== "#ffffff") params.set("bg", design.bg.slice(1));
  const query = params.toString();
  return `${appBase()}/api/qr/${slug}.${format}${query ? `?${query}` : ""}`;
}

export function dashboardUrl(codeId?: string): string {
  return codeId ? `${appBase()}/dashboard/codes/${codeId}` : `${appBase()}/dashboard`;
}

export function signupUrl(next?: string): string {
  return next ? `${appBase()}/signup?next=${encodeURIComponent(next)}` : `${appBase()}/signup`;
}
