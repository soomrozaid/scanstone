/**
 * Pro branded-code options stored in qr_codes.design (jsonb). Pure helpers,
 * shared by the server actions (entitlement checks), the renderers and the UI.
 * Colors, module shapes and SVG stay free on every plan; only these are Pro.
 */
import type { EyeStyle, ModuleShape } from "./svg";
import { clampLogo, LOGO_PATH_PATTERN, type LogoSetting } from "./logo";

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
  /** Pro center logo: where the uploaded PNG lives and how it is laid out. */
  logo?: LogoSetting;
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
  if (d.logo && LOGO_PATH_PATTERN.test(d.logo.path)) {
    out.logo = { path: d.logo.path, ...clampLogo(d.logo.size, d.logo.pad) };
  }
  return out;
}

export function hasBranding(d: BrandingInput): boolean {
  return Object.keys(normalizeBranding(d)).length > 0;
}

export function sameBranding(a: Branding, b: Branding): boolean {
  const x = normalizeBranding(a);
  const y = normalizeBranding(b);
  return (
    x.eye === y.eye &&
    x.frame === y.frame &&
    x.caption === y.caption &&
    x.logo?.path === y.logo?.path &&
    x.logo?.size === y.logo?.size &&
    x.logo?.pad === y.logo?.pad
  );
}

/**
 * Server-side Pro check for a design save. Free accounts may keep branding a
 * code already has (from a Pro period, so printed artwork and destination
 * edits never break) and may switch parts of it off, but can't add or change
 * any of it.
 */
export function brandingAllowed(opts: {
  pro: boolean;
  next: BrandingInput;
  previous?: BrandingInput | null;
}): boolean {
  if (opts.pro) return true;
  const next = normalizeBranding(opts.next);
  if (Object.keys(next).length === 0) return true;
  if (!opts.previous) return false;
  const prev = normalizeBranding(opts.previous);
  const kept = <K extends keyof Branding>(k: K) =>
    next[k] === undefined ||
    sameBranding({ [k]: next[k] } as Branding, { [k]: prev[k] } as Branding);
  return (["eye", "frame", "caption", "logo"] as const).every(kept);
}

export const BRANDING_PRO_ERROR =
  "Frames, captions, corner styles and center logos are part of Pro. Switch them off to save, or upgrade to keep them. Your colors and shape are free.";
