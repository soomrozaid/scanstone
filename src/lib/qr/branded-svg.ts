import { buildMatrix } from "./matrix";
import { renderQRSvg, type QRRenderOptions } from "./svg";
import { hasBranding, type Branding } from "./branding";
import { frameLayout } from "./frame-layout";
import { LOGO_DATA_URI_PATTERN } from "./logo";

export type BrandedRenderOptions = QRRenderOptions & Branding;

const HEX = /^#[0-9a-fA-F]{6}$/;

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function n(v: number): string {
  return Number(v.toFixed(3)).toString();
}

/**
 * A code with an optional Pro frame and caption. With no frame or caption,
 * this is exactly renderQRSvg's output, so plain codes are unchanged.
 */
export function renderBrandedSvg(data: string, opts: BrandedRenderOptions = {}): string {
  const qr = renderQRSvg(data, opts);
  if (!hasBranding({ frame: opts.frame, caption: opts.caption })) return qr;

  const fg = HEX.test(opts.fg ?? "") ? (opts.fg as string) : "#1c1917";
  const bg = HEX.test(opts.bg ?? "") ? (opts.bg as string) : "#ffffff";
  const quiet = Math.max(2, Math.min(8, opts.quietZone ?? 4));
  const hasLogo = !!opts.logoImage && LOGO_DATA_URI_PATTERN.test(opts.logoImage.href);
  const size = buildMatrix(data, hasLogo ? "H" : (opts.ecc ?? "M")).size + quiet * 2;
  const L = frameLayout(size, opts);

  let out =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(L.width)} ${n(L.height)}" ` +
    `shape-rendering="geometricPrecision" role="img" aria-label="${esc(
      L.caption ? `QR code: ${L.caption.text}` : "QR code",
    )}">`;
  if (L.fillBackground) out += `<rect width="${n(L.width)}" height="${n(L.height)}" fill="${bg}"/>`;
  if (L.border) {
    const b = L.border;
    out += `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" rx="${n(b.r)}" fill="none" stroke="${fg}" stroke-width="${n(b.stroke)}"/>`;
  }
  if (L.banner) {
    const o = L.banner.outer;
    const c = L.banner.card;
    out += `<rect x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}" rx="${n(o.r)}" fill="${fg}"/>`;
    out += `<rect x="${n(c.x)}" y="${n(c.y)}" width="${n(c.w)}" height="${n(c.h)}" rx="${n(c.r)}" fill="${bg}"/>`;
  }
  // Nest the plain code so its geometry is byte-for-byte the tested renderer.
  out += qr.replace(
    "<svg ",
    `<svg x="${n(L.qrX)}" y="${n(L.qrY)}" width="${n(L.qrSize)}" height="${n(L.qrSize)}" `,
  );
  if (L.caption) {
    const c = L.caption;
    out +=
      `<text x="${n(c.cx)}" y="${n(c.baseline)}" text-anchor="middle" ` +
      `font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${n(c.size)}" ` +
      `fill="${c.color === "fg" ? fg : bg}">${esc(c.text)}</text>`;
  }
  return out + `</svg>`;
}

/** Width/height ratio from an SVG's viewBox, for rasterizing non-square art. */
export function svgAspect(svg: string): number {
  const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  if (!m) return 1;
  const w = Number(m[1]);
  const h = Number(m[2]);
  return w > 0 && h > 0 ? w / h : 1;
}
