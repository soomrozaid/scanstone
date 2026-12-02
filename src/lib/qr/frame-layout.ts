/**
 * Geometry for a framed, captioned code, in QR module units. Both the SVG and
 * the PDF renderer draw from this, so downloads match the preview.
 */
import {
  BANNER_DEFAULT_CAPTION,
  normalizeBranding,
  type Branding,
  type FrameStyle,
} from "./branding";

export interface FrameLayout {
  width: number;
  height: number;
  /** Top-left of the QR (its own square includes the 4-module quiet zone). */
  qrX: number;
  qrY: number;
  qrSize: number;
  frame: FrameStyle;
  /** Whole-canvas background fill (not drawn for banner, which has its own shape). */
  fillBackground: boolean;
  border?: { x: number; y: number; w: number; h: number; r: number; stroke: number };
  banner?: {
    outer: { x: number; y: number; w: number; h: number; r: number };
    card: { x: number; y: number; w: number; h: number; r: number };
  };
  caption?: {
    text: string;
    /** Horizontal center and alphabetic baseline. */
    cx: number;
    baseline: number;
    size: number;
    /** "fg" draws in ink, "bg" in paper (on the banner band). */
    color: "fg" | "bg";
    width: number;
  };
}

// Helvetica-Bold advance widths (per 1000 em) for printable ASCII 32..126.
const HB = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

/** Caption width at a font size of 1 (bold sans; Helvetica/Arial metrics). */
export function captionWidth(text: string): number {
  let w = 0;
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    w += (c >= 32 && c <= 126 ? HB[c - 32]! : 611) / 1000;
  }
  return w;
}

export function frameLayout(qrSize: number, design: Branding): FrameLayout {
  const b = normalizeBranding(design);
  const frame: FrameStyle = b.frame ?? "none";
  const text = b.caption ?? (frame === "banner" ? BANNER_DEFAULT_CAPTION : "");
  const T = qrSize;
  const baseSize = T * 0.1;

  const fit = (avail: number) => {
    const w1 = captionWidth(text);
    return w1 > 0 ? Math.min(baseSize, avail / w1) : baseSize;
  };

  if (frame === "none") {
    if (!text) {
      return { width: T, height: T, qrX: 0, qrY: 0, qrSize: T, frame, fillBackground: true };
    }
    const size = fit(T - 4);
    const height = T + baseSize * 1.6;
    return {
      width: T,
      height,
      qrX: 0,
      qrY: 0,
      qrSize: T,
      frame,
      fillBackground: true,
      caption: { text, cx: T / 2, baseline: T + baseSize * 0.85, size, color: "fg", width: captionWidth(text) * size },
    };
  }

  const m = 1.5;
  const W = T + 2 * m;

  if (frame === "border") {
    const stroke = 1;
    const capH = text ? baseSize * 1.7 : 0;
    const H = T + 2 * m + capH;
    const size = fit(W - 2 * m - 2);
    return {
      width: W,
      height: H,
      qrX: m,
      qrY: m,
      qrSize: T,
      frame,
      fillBackground: true,
      border: { x: stroke / 2, y: stroke / 2, w: W - stroke, h: H - stroke, r: 2, stroke },
      caption: text
        ? { text, cx: W / 2, baseline: m + T + baseSize * 0.75, size, color: "fg", width: captionWidth(text) * size }
        : undefined,
    };
  }

  // banner: ink band with the caption in paper color under a paper card.
  const band = baseSize * 2.1;
  const H = T + 2 * m + band;
  const size = fit(W - 2 * m - 1);
  return {
    width: W,
    height: H,
    qrX: m,
    qrY: m,
    qrSize: T,
    frame,
    fillBackground: false,
    banner: {
      outer: { x: 0, y: 0, w: W, h: H, r: 2.5 },
      card: { x: 0.75, y: 0.75, w: W - 1.5, h: T + 2 * m - 0.75, r: 1.75 },
    },
    caption: {
      text,
      cx: W / 2,
      baseline: T + 2 * m + band / 2 + size * 0.36,
      size,
      color: "bg",
      width: captionWidth(text) * size,
    },
  };
}
