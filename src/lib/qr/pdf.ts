/**
 * Print-ready vector PDF of a (optionally framed) code. Dependency-free: the
 * modules, eyes and frame are drawn as filled vector paths, and the caption
 * uses the built-in Helvetica-Bold font, so nothing needs embedding.
 */
import { buildMatrix, type ECC } from "./matrix";
import { eyeRadii, inFinder, type EyeStyle, type ModuleShape } from "./svg";
import { normalizeBranding, type Branding } from "./branding";
import { frameLayout } from "./frame-layout";
import { clampLogo, logoGeometry, underLogo } from "./logo";

export interface PdfOptions extends Branding {
  fg?: string;
  bg?: string;
  shape?: ModuleShape;
  ecc?: ECC;
  /**
   * Pro center logo as 8-bit RGB pixels already flattened onto the paper
   * color (see flattenRgba). Forces error correction level H.
   */
  logoPixels?: { width: number; height: number; rgb: Uint8Array; size: number; pad: number };
  /** Page (artwork) width in points. Default 4 in. */
  widthPt?: number;
  title?: string;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const K = 0.5522847498;

function n(v: number): string {
  return Number(v.toFixed(4)).toString();
}

function rgb(hex: string): string {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => n(c / 255)).join(" ");
}

/** Rounded rectangle as a closed path in y-down module space. */
function rr(x: number, y: number, w: number, h: number, r: number): string {
  const c = Math.max(0, Math.min(r, w / 2, h / 2));
  if (c === 0) return `${n(x)} ${n(y)} ${n(w)} ${n(h)} re\n`;
  const k = c * K;
  return (
    `${n(x + c)} ${n(y)} m\n` +
    `${n(x + w - c)} ${n(y)} l\n` +
    `${n(x + w - c + k)} ${n(y)} ${n(x + w)} ${n(y + c - k)} ${n(x + w)} ${n(y + c)} c\n` +
    `${n(x + w)} ${n(y + h - c)} l\n` +
    `${n(x + w)} ${n(y + h - c + k)} ${n(x + w - c + k)} ${n(y + h)} ${n(x + w - c)} ${n(y + h)} c\n` +
    `${n(x + c)} ${n(y + h)} l\n` +
    `${n(x + c - k)} ${n(y + h)} ${n(x)} ${n(y + h - c + k)} ${n(x)} ${n(y + h - c)} c\n` +
    `${n(x)} ${n(y + c)} l\n` +
    `${n(x)} ${n(y + c - k)} ${n(x + c - k)} ${n(y)} ${n(x + c)} ${n(y)} c\nh\n`
  );
}

/** PDF literal string in WinAnsi (Latin-1 range), ASCII-only bytes. */
function pdfString(s: string): string {
  let out = "(";
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    if (ch === "\\" || ch === "(" || ch === ")") out += "\\" + ch;
    else if (c >= 32 && c <= 126) out += ch;
    else if (c >= 160 && c <= 255) out += "\\" + c.toString(8).padStart(3, "0");
    else out += "?";
  }
  return out + ")";
}

export function renderQRPdf(data: string, opts: PdfOptions = {}): Uint8Array {
  const fg = HEX.test(opts.fg ?? "") ? (opts.fg as string) : "#1c1917";
  const bg = HEX.test(opts.bg ?? "") ? (opts.bg as string) : "#ffffff";
  const shape: ModuleShape = opts.shape ?? "square";
  const eye: EyeStyle | undefined = normalizeBranding({ eye: opts.eye }).eye;
  const quiet = 4;
  const lp = opts.logoPixels
    ? { ...opts.logoPixels, ...clampLogo(opts.logoPixels.size, opts.logoPixels.pad) }
    : null;
  const m = buildMatrix(data, lp ? "H" : (opts.ecc ?? "M"));
  const geo = lp ? logoGeometry(m.size, lp.size, lp.pad) : null;
  const T = m.size + quiet * 2;
  const L = frameLayout(T, opts);
  const widthPt = opts.widthPt ?? 288;
  const s = widthPt / L.width;
  const heightPt = L.height * s;

  let c = `q\n${n(s)} 0 0 ${n(-s)} 0 ${n(heightPt)} cm\n`;
  if (L.fillBackground) c += `${rgb(bg)} rg\n0 0 ${n(L.width)} ${n(L.height)} re\nf\n`;
  if (L.banner) {
    const o = L.banner.outer;
    const k = L.banner.card;
    c += `${rgb(fg)} rg\n${rr(o.x, o.y, o.w, o.h, o.r)}f\n`;
    c += `${rgb(bg)} rg\n${rr(k.x, k.y, k.w, k.h, k.r)}f\n`;
  }
  if (L.border) {
    const b = L.border;
    c += `${rgb(fg)} RG\n${n(b.stroke)} w\n${rr(b.x, b.y, b.w, b.h, b.r)}S\n`;
  }

  // The code: paper square with quiet zone, then ink modules and eyes.
  const ox = L.qrX + quiet;
  const oy = L.qrY + quiet;
  c += `${rgb(bg)} rg\n${n(L.qrX)} ${n(L.qrY)} ${n(T)} ${n(T)} re\nf\n${rgb(fg)} rg\n`;
  for (let row = 0; row < m.size; row++) {
    for (let col = 0; col < m.size; col++) {
      if (!m.get(row, col) || inFinder(row, col, m.size)) continue;
      if (geo && underLogo(row, col, geo)) continue;
      const x = ox + col;
      const y = oy + row;
      if (shape === "dot") c += rr(x + 0.025, y + 0.025, 0.95, 0.95, 0.475);
      else if (shape === "rounded") c += rr(x + 0.04, y + 0.04, 0.92, 0.92, 0.28);
      else c += `${n(x)} ${n(y)} 1 1 re\n`;
    }
  }
  c += "f\n";
  const { r, ri } = eyeRadii(shape, eye);
  for (const [ex, ey] of [
    [ox, oy],
    [ox + m.size - 7, oy],
    [ox, oy + m.size - 7],
  ] as const) {
    c += rr(ex, ey, 7, 7, r) + rr(ex + 1, ey + 1, 5, 5, Math.max(0, r - 0.75)) + "f*\n";
    c += rr(ex + 2, ey + 2, 3, 3, ri) + "f\n";
  }

  if (lp && geo) {
    c += `${rgb(bg)} rg\n${rr(ox + geo.box.x, oy + geo.box.y, geo.box.w, geo.box.w, 0.8)}f\n`;
    const w = geo.image.w;
    c += `q\n${n(w)} 0 0 ${n(-w)} ${n(ox + geo.image.x)} ${n(oy + geo.image.y + w)} cm\n/Im1 Do\nQ\n`;
  }

  if (L.caption) {
    const k = L.caption;
    const x = k.cx - k.width / 2;
    c +=
      `${rgb(k.color === "fg" ? fg : bg)} rg\nBT\n/F1 ${n(k.size)} Tf\n` +
      `1 0 0 -1 ${n(x)} ${n(k.baseline)} Tm\n${pdfString(k.text)} Tj\nET\n`;
  }
  c += "Q\n";

  const title = pdfString(opts.title ?? "Scanstone QR code");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(widthPt)} ${n(heightPt)}] ` +
      `/Resources << /Font << /F1 4 0 R >>${lp ? " /XObject << /Im1 7 0 R >>" : ""} >> /Contents 5 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Length ${c.length} >>\nstream\n${c}endstream`,
    `<< /Title ${title} /Producer (Scanstone) >>`,
  ];
  if (lp) {
    // Hex-encoded so the whole file stays plain ASCII.
    let hex = "";
    for (const b of lp.rgb) hex += (b < 16 ? "0" : "") + b.toString(16);
    hex += ">";
    objects.push(
      `<< /Type /XObject /Subtype /Image /Width ${lp.width} /Height ${lp.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length ${hex.length} >>\n` +
        `stream\n${hex}\nendstream`,
    );
  }
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Every byte above is ASCII, so string length equals byte length.
  return new TextEncoder().encode(pdf);
}
