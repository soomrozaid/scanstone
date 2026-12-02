/**
 * Pro branded-code options stored in qr_codes.design (jsonb). Pure helpers,
 * shared by the server actions (entitlement checks), the renderers and the UI.
 * Colors, module shapes and SVG stay free on every plan; only these are Pro.
 */
import type { EyeStyle, ModuleShape } from "./svg";

/** The eye style a shape uses when the user hasn't picked one. */
export function implicitEye(shape: ModuleShape = "square"): EyeStyle {
  return shape === "dot" ? "circle" : shape;
}

export type FrameStyle = "none" | "border" | "banner";

export const FRAME_STYLES: FrameStyle[] = ["none", "border", "banner"];
export const EYE_STYLES: EyeStyle[] = ["square", "rounded", "circle"];
export const CAPTION_MAX = 32;
/** Printable Latin-1, so the caption renders the same in SVG, PNG and PDF. */
export const CAPTION_PATTERN = /^[\x20-\x7E\u00A0-\u00FF]*$/;
export const CAPTION_PRESETS = ["Scan me", "Scan for menu", "Scan to visit our site"];
/** Shown on a banner frame when no caption is set. */
export const BANNER_DEFAULT_CAPTION = "Scan me";

export interface Branding {
  eye?: EyeStyle;
  frame?: FrameStyle;
  caption?: string;
}

export type BrandingInput = Branding & { shape?: ModuleShape };

/** Canonical form: unset values dropped, so "none"/"" never count as branding. */
export function normalizeBranding(
  d: BrandingInput,
): Branding {
  const out: Branding = {};
  if (d.eye && EYE_STYLES.includes(d.eye) && d.eye !== implicitEye(d.shape ?? "square")) {
    out.eye = d.eye;
  }
  if (d.frame && d.frame !== "none" && FRAME_STYLES.includes(d.frame)) out.frame = d.frame;
  const caption = (d.caption ?? "").trim();
  if (caption) out.caption = caption;
  return out;
}

export function hasBranding(d: BrandingInput): boolean {
  return Object.keys(normalizeBranding(d)).length > 0;
}

export function sameBranding(a: Branding, b: Branding): boolean {
  const x = normalizeBranding(a);
  const y = normalizeBranding(b);
  return x.eye === y.eye && x.frame === y.frame && x.caption === y.caption;
}

/**
 * Server-side Pro check for a design save. Free accounts may keep branding a
 * code already has (from a Pro period, so printed artwork and destination
 * edits never break), but can't add or change it.
 */
export function brandingAllowed(opts: {
  pro: boolean;
  next: BrandingInput;
  previous?: BrandingInput | null;
}): boolean {
  if (opts.pro) return true;
  if (!hasBranding(opts.next)) return true;
  return opts.previous ? sameBranding(opts.previous, opts.next) : false;
}

export const BRANDING_PRO_ERROR =
  "Frames, captions and corner styles are part of Pro. Switch them off to save, or upgrade to keep them. Your colors and shape are free.";
