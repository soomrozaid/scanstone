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

const url = "https://scst.one/abc23456";

function decodePng(buf: Buffer): string | null {
  const { data, width, height } = PNG.sync.read(buf);
  return jsQR(new Uint8ClampedArray(data), width, height)?.data ?? null;
}

function decodeSvg(svg: string): string | null {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 512 } })
    .render()
    .asPng();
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

describe("independent eye styles", () => {
  it("stays scannable when the eyes differ from the modules", () => {
    expect(decodeSvg(renderQRSvg(url, { shape: "rounded", eye: "square" }))).toBe(url);
    expect(decodeSvg(renderQRSvg(url, { shape: "square", eye: "circle" }))).toBe(url);
  });

  it("matches the historical default when no eye is set", () => {
    const implicit = renderQRSvg(url, { shape: "rounded" });
    const explicit = renderQRSvg(url, { shape: "rounded", eye: "rounded" });
    expect(explicit).toBe(implicit);
  });
});

describe("framed SVG", () => {
  it("returns the plain renderer output when there is no frame or caption", () => {
    const opts = { fg: "#1f5248", bg: "#f2efe6", shape: "rounded" as const };
    expect(renderBrandedSvg(url, opts)).toBe(renderQRSvg(url, opts));
  });

  it("escapes a caption so it cannot break out of the SVG", () => {
    const svg = renderBrandedSvg(url, {
      frame: "border",
      caption: `Scan </text><script>alert(1)</script>`,
    });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("Scan &lt;/text&gt;&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(decodeSvg(svg)).toBe(url);
  });

  const frames = [
    { frame: "none" as const, caption: "Scan for menu" },
    { frame: "border" as const, caption: "Scan me", shape: "dot" as const, eye: "square" as const },
    {
      frame: "banner" as const,
      shape: "rounded" as const,
      eye: "circle" as const,
      fg: "#1f5248",
      bg: "#f2efe6",
    },
  ];

  for (const opts of frames) {
    it(`scans with ${opts.frame}${opts.caption ? " and a caption" : ""}`, () => {
      expect(decodeSvg(renderBrandedSvg(url, opts))).toBe(url);
    });
  }
});

describe("print-ready PDF", () => {
  it("writes a vector PDF with Helvetica-Bold and the caption", () => {
    const pdf = renderQRPdf(url, {
      frame: "banner",
      caption: "Café menu",
      title: "scanstone-abc23456",
    });
    const text = Buffer.from(pdf).toString("latin1");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Helvetica-Bold");
    expect(text).toContain("Caf\\351 menu");
    expect(text).toContain("%%EOF");
  });

  it.skipIf(!hasPdftoppm())("rasterizes to a scannable code for each frame", () => {
    const dir = mkdtempSync(join(tmpdir(), "scanstone-pdf-"));
    const combos = [
      { frame: "none" as const },
      { frame: "none" as const, caption: "Scan for menu" },
      { frame: "border" as const, caption: "Scan me", shape: "dot" as const, eye: "square" as const },
      { frame: "banner" as const, shape: "rounded" as const, eye: "circle" as const, fg: "#1f5248", bg: "#f2efe6" },
    ];
    combos.forEach((opts, i) => {
      const base = join(dir, `c${i}`);
      writeFileSync(`${base}.pdf`, renderQRPdf(url, opts));
      execFileSync("pdftoppm", ["-png", "-r", "200", "-singlefile", `${base}.pdf`, base]);
      expect(decodePng(readFileSync(`${base}.png`)), `pdf ${i}`).toBe(url);
    });
  });
});
