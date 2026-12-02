import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { renderQRSvg } from "../svg";
import { renderBrandedSvg } from "../branded-svg";
import { renderQRPdf } from "../pdf";
import { buildMatrix } from "../matrix";
import {
  clampLogo,
  flattenRgba,
  LOGO_BOX_MAX,
  LOGO_PAD_MAX,
  LOGO_SIZE_MAX,
  logoGeometry,
  validateLogoPng,
  withLogo,
} from "../logo";
import { brandingAllowed, normalizeBranding } from "../branding";

const url = "https://scst.one/abc23456";
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PATH = `${USER}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png`;

/** A busy, dark, worst-case logo: dark disc with stripes on a transparent square. */
function makeLogoPng(px = 128, opaque = false): Buffer {
  const png = new PNG({ width: px, height: px });
  for (let y = 0; y < px; y++) {
    for (let x = 0; x < px; x++) {
      const i = (y * px + x) * 4;
      const dx = x - px / 2;
      const dy = y - px / 2;
      const inside = dx * dx + dy * dy < (px / 2) ** 2;
      const stripe = Math.floor(x / 8) % 2 === 0;
      png.data[i] = stripe ? 20 : 200;
      png.data[i + 1] = stripe ? 20 : 30;
      png.data[i + 2] = stripe ? 20 : 30;
      png.data[i + 3] = opaque || inside ? 255 : 0;
    }
  }
  return PNG.sync.write(png);
}

const logoPng = makeLogoPng();
const href = `data:image/png;base64,${logoPng.toString("base64")}`;

function decodePng(buf: Buffer): string | null {
  const { data, width, height } = PNG.sync.read(buf);
  return jsQR(new Uint8ClampedArray(data), width, height)?.data ?? null;
}

function decodeSvg(svg: string, width = 600): string | null {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
  return decodePng(Buffer.from(png));
}

function hasPdftoppm(): boolean {
  try {
    execFileSync("pdftoppm", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

describe("logo geometry", () => {
  it("never lets the backing box pass the cap, even at max size and padding", () => {
    const c = clampLogo(99, 99);
    expect(c.size).toBe(LOGO_SIZE_MAX);
    expect(c.size + 2 * c.pad).toBeLessThanOrEqual(LOGO_BOX_MAX);
    expect(LOGO_PAD_MAX).toBeGreaterThanOrEqual(c.pad);
  });

  it("keeps the box centered on whole modules and well under the ECC H budget", () => {
    for (const modules of [29, 33, 37, 41]) {
      const g = logoGeometry(modules, 22, 4);
      expect(g.box.x * 2 + g.box.w).toBe(modules);
      // Area of the box vs the grid: level H restores up to 30% of codewords.
      expect((g.box.w * g.box.w) / (modules * modules)).toBeLessThan(0.14);
      // Never touches a finder (7 modules plus separator).
      expect(g.box.x).toBeGreaterThan(8);
    }
  });
});

describe("center logo in SVG", () => {
  it("builds the code at error correction level H", () => {
    const withIt = renderQRSvg(url, { logoImage: { href, size: 18, pad: 2 } });
    const without = renderQRSvg(url, {});
    const hSize = buildMatrix(url, "H").size;
    const mSize = buildMatrix(url, "M").size;
    expect(hSize).toBeGreaterThan(mSize);
    expect(withIt).toContain(`viewBox="0 0 ${hSize + 8} ${hSize + 8}"`);
    expect(without).toContain(`viewBox="0 0 ${mSize + 8} ${mSize + 8}"`);
  });

  it("leaves a plain code byte-for-byte unchanged when there is no logo", () => {
    expect(renderQRSvg(url, { shape: "rounded" })).toBe(
      renderQRSvg(url, { shape: "rounded", logoImage: undefined }),
    );
  });

  it("embeds only PNG data URIs, nothing else", () => {
    const bad = [
      "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
      'data:image/png;base64,AAAA"/><script>alert(1)</script>',
      "https://example.com/logo.png",
      "javascript:alert(1)",
    ];
    for (const b of bad) {
      const svg = renderQRSvg(url, { logoImage: { href: b, size: 18, pad: 2 } });
      expect(svg).not.toContain("<image");
      expect(svg).not.toContain("script");
    }
    expect(renderQRSvg(url, { logoImage: { href, size: 18, pad: 2 } })).toContain("<image");
  });

  // jsQR is stricter than phone cameras and already fails on plain dot-shaped
  // codes at most widths (even with no logo), so dot is not a useful oracle
  // here. Square and rounded are, and they share the exact knockout logic.
  const shapes = [
    { shape: "square" as const, width: 600 },
    { shape: "rounded" as const, width: 600 },
  ];
  const layouts = [
    { size: 10, pad: 0 },
    { size: 18, pad: 2 },
    { size: 22, pad: 4 },
  ];
  for (const { shape, width } of shapes) {
    for (const l of layouts) {
      it(`scans with a ${l.size}% logo and ${l.pad}% padding on ${shape} modules`, () => {
        const svg = renderQRSvg(url, { shape, logoImage: { href, ...l } });
        expect(decodeSvg(svg, width)).toBe(url);
      });
    }
  }

  it("scans with a dark custom color pair and a logo", () => {
    const svg = renderQRSvg(url, {
      fg: "#1f5248",
      bg: "#f2efe6",
      shape: "rounded",
      logoImage: { href, size: 22, pad: 4 },
    });
    expect(decodeSvg(svg)).toBe(url);
  });

  it("scans with the opaque logo, a frame and a caption together", () => {
    const opaque = `data:image/png;base64,${makeLogoPng(96, true).toString("base64")}`;
    for (const frame of ["border", "banner"] as const) {
      const svg = renderBrandedSvg(url, {
        frame,
        caption: "Scan for menu",
        logoImage: { href: opaque, size: 20, pad: 3 },
      });
      expect(svg).toContain("<image");
      expect(decodeSvg(svg, 700)).toBe(url);
    }
  });

  it("draws fewer modules on a dot code once the logo box is knocked out", () => {
    const withIt = renderQRSvg(url, { shape: "dot", logoImage: { href, size: 18, pad: 2 } });
    const without = renderQRSvg(url, { shape: "dot", ecc: "H" });
    const count = (svg: string) => (svg.match(/a0\.475/g) ?? []).length;
    expect(count(withIt)).toBeLessThan(count(without));
  });

  it("withLogo pairs a saved logo with its data URI and drops it otherwise", () => {
    const design = { fg: "#000000", logo: { path: PATH, size: 18, pad: 2 } };
    expect(withLogo(design, href).logoImage?.href).toBe(href);
    expect(withLogo(design, null).logoImage).toBeUndefined();
    expect(withLogo(design, "data:text/html;base64,AAAA").logoImage).toBeUndefined();
  });
});

describe("center logo in the PDF", () => {
  function pixels(bg: string) {
    const png = PNG.sync.read(logoPng);
    return {
      width: png.width,
      height: png.height,
      rgb: flattenRgba(png.data, bg),
      size: 22,
      pad: 4,
    };
  }

  it("embeds an image object and stays plain ASCII", () => {
    const pdf = Buffer.from(renderQRPdf(url, { logoPixels: pixels("#ffffff") }));
    const text = pdf.toString("latin1");
    expect(text).toContain("/Subtype /Image");
    expect(text).toContain("/Im1 Do");
    expect(text.endsWith("%%EOF\n")).toBe(true);
    expect([...pdf].every((b) => b < 128)).toBe(true);
  });

  it.skipIf(!hasPdftoppm())("rasterizes to a scannable code with the logo, framed or not", () => {
    const dir = mkdtempSync(join(tmpdir(), "scanstone-logo-pdf-"));
    const combos = [
      { bg: "#ffffff", opts: {} },
      { bg: "#f2efe6", opts: { fg: "#1f5248", bg: "#f2efe6", shape: "rounded" as const } },
      { bg: "#ffffff", opts: { frame: "banner" as const, caption: "Scan me" } },
    ];
    combos.forEach((c, i) => {
      const base = join(dir, `l${i}`);
      writeFileSync(`${base}.pdf`, renderQRPdf(url, { ...c.opts, logoPixels: pixels(c.bg) }));
      execFileSync("pdftoppm", ["-png", "-r", "200", "-singlefile", `${base}.pdf`, base]);
      expect(decodePng(readFileSync(`${base}.png`)), `pdf ${i}`).toBe(url);
    });
  });
});

describe("uploaded logo validation", () => {
  it("accepts a square PNG within limits", () => {
    expect(validateLogoPng(logoPng)).toEqual({ ok: true, width: 128, height: 128 });
  });

  it("rejects SVG, JPEG, WebP and script disguised as an image", () => {
    const enc = new TextEncoder();
    const svg = enc.encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'.padEnd(64, " "));
    const jpeg = new Uint8Array(64);
    jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
    const webp = enc.encode("RIFF\0\0\0\0WEBPVP8 ".padEnd(64, " "));
    for (const f of [svg, jpeg, webp, new Uint8Array(0), enc.encode("hello")]) {
      expect(validateLogoPng(f).ok).toBe(false);
    }
  });

  it("rejects non-square, tiny, huge and oversized files", () => {
    const wide = new PNG({ width: 64, height: 32 });
    expect(validateLogoPng(PNG.sync.write(wide)).ok).toBe(false);
    expect(validateLogoPng(PNG.sync.write(new PNG({ width: 16, height: 16 }))).ok).toBe(false);
    expect(validateLogoPng(PNG.sync.write(new PNG({ width: 600, height: 600 }))).ok).toBe(false);
    const big = new Uint8Array(logoPng.length + 400_000);
    big.set(logoPng);
    expect(validateLogoPng(big).ok).toBe(false);
  });
});

describe("center logo is Pro", () => {
  const logo = { path: PATH, size: 18, pad: 2 };

  it("ignores a logo with a path that is not our own uuid/uuid.png layout", () => {
    expect(normalizeBranding({ logo: { path: "../../etc/passwd", size: 18, pad: 2 } })).toEqual({});
    expect(normalizeBranding({ logo: { path: "x/y.svg", size: 18, pad: 2 } })).toEqual({});
    expect(normalizeBranding({ logo })).toEqual({ logo });
  });

  it("blocks a Free account from adding or changing a logo", () => {
    expect(brandingAllowed({ pro: false, next: { logo } })).toBe(false);
    expect(
      brandingAllowed({ pro: false, next: { logo: { ...logo, size: 20 } }, previous: { logo } }),
    ).toBe(false);
    expect(brandingAllowed({ pro: true, next: { logo } })).toBe(true);
  });

  it("lets a downgraded account keep or remove a saved logo, not edit it", () => {
    expect(brandingAllowed({ pro: false, next: { logo }, previous: { logo } })).toBe(true);
    expect(brandingAllowed({ pro: false, next: {}, previous: { logo } })).toBe(true);
    const framed = { logo, frame: "border" as const };
    expect(brandingAllowed({ pro: false, next: { logo }, previous: framed })).toBe(true);
    expect(brandingAllowed({ pro: false, next: { ...framed, caption: "Hi" }, previous: framed })).toBe(false);
  });
});

describe("design form with a logo", () => {
  it("reads the logo fields and clamps size and padding", async () => {
    const { designFromForm } = await import("@/lib/validate");
    const f = new FormData();
    f.set("logo_path", PATH);
    f.set("logo_size", "18");
    f.set("logo_pad", "2");
    expect(designFromForm(f).logo).toEqual({ path: PATH, size: 18, pad: 2 });

    const big = new FormData();
    big.set("logo_path", PATH);
    big.set("logo_size", "22");
    big.set("logo_pad", "4");
    expect(designFromForm(big).logo).toEqual({ path: PATH, size: 22, pad: 4 });

    const bad = new FormData();
    bad.set("logo_path", "other-user/evil.png");
    expect(() => designFromForm(bad)).toThrow();
    const oversize = new FormData();
    oversize.set("logo_path", PATH);
    oversize.set("logo_size", "90");
    expect(() => designFromForm(oversize)).toThrow();
  });
});
