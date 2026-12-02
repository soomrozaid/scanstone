"use client";

import { LOGO_RASTER_PX } from "@/lib/qr/logo";

export const LOGO_PICK_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
/** Source files above this are refused before decoding. */
export const LOGO_PICK_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Turn the picked image (PNG, JPEG, WebP or SVG) into a square PNG, in the
 * browser. Drawing an SVG onto a canvas runs no script and loads nothing
 * external, and what comes out is only pixels, so the server can accept PNG
 * and nothing else.
 */
export async function rasterizeLogo(file: File): Promise<{ blob: Blob; dataUri: string }> {
  if (!LOGO_PICK_TYPES.includes(file.type)) {
    throw new Error("Use a PNG, JPEG, WebP or SVG image.");
  }
  if (file.size > LOGO_PICK_MAX_BYTES) {
    throw new Error("That image is too large. Use one under 5 MB.");
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Couldn't read that image."));
      img.src = url;
    });
    const sw = img.naturalWidth || LOGO_RASTER_PX;
    const sh = img.naturalHeight || LOGO_RASTER_PX;
    const scale = Math.min(LOGO_RASTER_PX / sw, LOGO_RASTER_PX / sh);
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement("canvas");
    canvas.width = LOGO_RASTER_PX;
    canvas.height = LOGO_RASTER_PX;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't read that image.");
    ctx.drawImage(img, (LOGO_RASTER_PX - w) / 2, (LOGO_RASTER_PX - h) / 2, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Couldn't read that image.");
    const dataUri = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error("Couldn't read that image."));
      r.readAsDataURL(blob);
    });
    return { blob, dataUri };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Decode a PNG data URI to RGBA pixels, for the PDF writer. */
export async function decodeLogoPixels(
  dataUri: string,
): Promise<{ width: number; height: number; rgba: Uint8ClampedArray }> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Logo decode failed"));
    img.src = dataUri;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, rgba: data };
}
