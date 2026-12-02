"use client";

import { renderBrandedSvg, svgAspect, type BrandedRenderOptions } from "@/lib/qr/branded-svg";
import { renderQRPdf } from "@/lib/qr/pdf";
import { flattenRgba } from "@/lib/qr/logo";
import { decodeLogoPixels } from "@/components/qr/logo-raster";

function triggerDownload(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadSvg(
  data: string,
  options: BrandedRenderOptions,
  filename: string,
) {
  const svg = renderBrandedSvg(data, options);
  const blob = new Blob([svg], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${filename}.svg`);
  URL.revokeObjectURL(url);
}

export async function downloadPdf(
  data: string,
  options: BrandedRenderOptions,
  filename: string,
) {
  let logoPixels;
  if (options.logoImage) {
    // Flatten onto the paper color so the PDF needs no transparency support.
    const { width, height, rgba } = await decodeLogoPixels(options.logoImage.href);
    logoPixels = {
      width,
      height,
      rgb: flattenRgba(rgba, options.bg ?? "#ffffff"),
      size: options.logoImage.size,
      pad: options.logoImage.pad,
    };
  }
  const bytes = renderQRPdf(data, { ...options, logoPixels, title: filename });
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${filename}.pdf`);
  URL.revokeObjectURL(url);
}

export async function downloadPng(
  data: string,
  options: BrandedRenderOptions,
  filename: string,
  sizePx = 2048,
) {
  const svg = renderBrandedSvg(data, options);
  const aspect = svgAspect(svg);
  const svgUrl = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml" }),
  );
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("SVG rasterization failed"));
      img.src = svgUrl;
    });
    const canvas = document.createElement("canvas");
    if (aspect >= 1) {
      canvas.width = sizePx;
      canvas.height = Math.max(1, Math.round(sizePx / aspect));
    } else {
      canvas.height = sizePx;
      canvas.width = Math.max(1, Math.round(sizePx * aspect));
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("PNG encoding failed");
    const pngUrl = URL.createObjectURL(blob);
    triggerDownload(pngUrl, `${filename}.png`);
    URL.revokeObjectURL(pngUrl);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
