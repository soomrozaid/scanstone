/**
 * Pro center-logo helpers: geometry, validation and pixel prep. Pure and
 * dependency-free so the SVG renderer, the PDF writer, the server actions and
 * the tests all agree on exactly where the logo sits.
 *
 * Safety model: a logo is only ever a PNG. The browser rasterizes the user's
 * PNG/JPEG/WebP/SVG into a PNG before upload (an SVG drawn to a canvas runs no
 * script), the server re-checks the bytes, and the renderers embed it only as
 * a base64 data URI inside an <image> element. A code that carries a logo is
 * always built at error correction level H, and the logo plus its backing box
 * is capped well under what level H can recover.
 */

export const LOGO_BUCKET = "code-logos";
export const LOGO_MAX_BYTES = 307200;
export const LOGO_MIN_PX = 32;
export const LOGO_MAX_PX = 512;
/** Side length the browser rasterizes to. */
export const LOGO_RASTER_PX = 256;

/** Logo image side as a percent of the QR's module grid. */
export const LOGO_SIZE_MIN = 10;
export const LOGO_SIZE_MAX = 22;
export const LOGO_SIZE_DEFAULT = 18;
/** Extra backing space on each side of the logo, in percent of the grid. */
export const LOGO_PAD_MIN = 0;
export const LOGO_PAD_MAX = 4;
export const LOGO_PAD_DEFAULT = 2;
/** The backing box never exceeds this share of the grid side (about 9% of the area). */
export const LOGO_BOX_MAX = 30;

export interface LogoSetting {
  /** Storage path: <user id>/<uuid>.png */
  path: string;
  size: number;
  pad: number;
}

/** What the renderers need: the image itself plus its size and padding. */
export interface LogoImage {
  href: string;
  size: number;
  pad: number;
}

export const LOGO_PATH_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/;

export const LOGO_DATA_URI_PATTERN = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;

export function clampLogo(size: number, pad: number): { size: number; pad: number } {
  const s = Math.round(Math.max(LOGO_SIZE_MIN, Math.min(LOGO_SIZE_MAX, Number.isFinite(size) ? size : LOGO_SIZE_DEFAULT)));
  let p = Math.round(Math.max(LOGO_PAD_MIN, Math.min(LOGO_PAD_MAX, Number.isFinite(pad) ? pad : LOGO_PAD_DEFAULT)));
  while (s + 2 * p > LOGO_BOX_MAX && p > 0) p--;
  return { size: s, pad: p };
}

/** Pairs an uploaded logo with the saved design settings, for the renderers. */
export function withLogo<T extends { logo?: LogoSetting }>(
  design: T,
  href: string | null | undefined,
): Omit<T, "logo"> & { logoImage?: LogoImage } {
  const { logo, ...rest } = design;
  if (!logo || !href || !LOGO_DATA_URI_PATTERN.test(href)) return rest;
  const c = clampLogo(logo.size, logo.pad);
  return { ...rest, logoImage: { href, ...c } };
}

export interface LogoGeometry {
  /** Backing box and image, in module units from the grid's top-left. */
  box: { x: number; y: number; w: number };
  image: { x: number; y: number; w: number };
}

/**
 * Where the logo sits inside a `modules`-wide grid. The box is rounded to
 * whole modules (and kept centered by forcing the same parity as the grid) so
 * the knocked-out area lines up with real modules.
 */
export function logoGeometry(modules: number, size: number, pad: number): LogoGeometry {
  const c = clampLogo(size, pad);
  let boxW = Math.max(3, Math.round(((c.size + 2 * c.pad) / 100) * modules));
  if ((boxW % 2) !== (modules % 2)) boxW += 1;
  const box = { x: (modules - boxW) / 2, y: (modules - boxW) / 2, w: boxW };
  const imgW = Math.min(boxW, (c.size / 100) * modules);
  const image = { x: (modules - imgW) / 2, y: (modules - imgW) / 2, w: imgW };
  return { box, image };
}

/** True when a module at (row, col) sits under the logo's backing box. */
export function underLogo(row: number, col: number, geo: LogoGeometry): boolean {
  const { x, y, w } = geo.box;
  return col >= x && col < x + w && row >= y && row < y + w;
}

/** Hex "#rrggbb" to [r, g, b]. */
export function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** Flatten RGBA onto a solid paper color, returning RGB (for the PDF). */
export function flattenRgba(rgba: ArrayLike<number>, bg: string): Uint8Array {
  const [br, bgc, bb] = hexToRgb(bg);
  const px = Math.floor(rgba.length / 4);
  const out = new Uint8Array(px * 3);
  for (let i = 0; i < px; i++) {
    const a = rgba[i * 4 + 3]! / 255;
    out[i * 3] = Math.round(rgba[i * 4]! * a + br * (1 - a));
    out[i * 3 + 1] = Math.round(rgba[i * 4 + 1]! * a + bgc * (1 - a));
    out[i * 3 + 2] = Math.round(rgba[i * 4 + 2]! * a + bb * (1 - a));
  }
  return out;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export type PngCheck =
  | { ok: true; width: number; height: number }
  | { ok: false; error: string };

/**
 * Server-side check of an uploaded logo. It must be a real PNG (signature and
 * IHDR first), square, within size limits, and small enough to store.
 */
export function validateLogoPng(bytes: Uint8Array): PngCheck {
  if (bytes.byteLength > LOGO_MAX_BYTES) {
    return { ok: false, error: "That logo file is too large. Use one under 300 KB." };
  }
  if (bytes.byteLength < 33 || PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) {
    return { ok: false, error: "The logo must be a PNG image." };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // First chunk must be a 13-byte IHDR.
  if (view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) {
    return { ok: false, error: "The logo must be a PNG image." };
  }
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width !== height) {
    return { ok: false, error: "The logo must be square." };
  }
  if (width < LOGO_MIN_PX || width > LOGO_MAX_PX) {
    return { ok: false, error: `The logo must be between ${LOGO_MIN_PX} and ${LOGO_MAX_PX} pixels.` };
  }
  return { ok: true, width, height };
}

/** A logo may only point into the saving user's own folder. */
export function logoOwnedBy(logo: LogoSetting | undefined, userId: string): boolean {
  return !logo || logo.path.startsWith(`${userId}/`);
}
