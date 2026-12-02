import { z } from "zod";
import { isBlockedDestinationHost } from "@/lib/destination-blocklist";
import {
  LOGO_PAD_MAX,
  LOGO_PAD_MIN,
  LOGO_PATH_PATTERN,
  LOGO_SIZE_DEFAULT,
  LOGO_PAD_DEFAULT,
  LOGO_SIZE_MAX,
  LOGO_SIZE_MIN,
} from "@/lib/qr/logo";
import {
  CAPTION_MAX,
  CAPTION_PATTERN,
  normalizeBranding,
} from "@/lib/qr/branding";


/** Hosts that must never be redirect destinations (SSRF/local-network). */
const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^\[?::1\]?$/,
  /\.local$/i,
  /^\[?f[cd][0-9a-f]{2}:/i,
];

export function validateDestinationUrl(
  raw: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const input = raw.trim();
  if (input.length === 0)
    return { ok: false, error: "Enter a destination URL." };
  if (input.length > 2048)
    return { ok: false, error: "URL is too long (2048 max)." };

  // Be forgiving: prepend https:// when the scheme is missing.
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(input)
    ? input
    : `https://${input}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, error: "That doesn't look like a valid URL." };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return {
      ok: false,
      error: "Only http and https destinations are allowed.",
    };
  }
  if (!url.hostname.includes(".")) {
    return { ok: false, error: "Use a full hostname, e.g. example.com." };
  }
  if (BLOCKED_HOST_PATTERNS.some((p) => p.test(url.hostname))) {
    return { ok: false, error: "That destination isn't allowed." };
  }
  if (isBlockedDestinationHost(url.hostname)) {
    return { ok: false, error: "That destination isn't allowed." };
  }
  if (url.username || url.password) {
    return {
      ok: false,
      error: "URLs with embedded credentials aren't allowed.",
    };
  }

  return { ok: true, url: url.toString() };
}

export const codeNameSchema = z
  .string()
  .trim()
  .min(1, "Give this code a name.")
  .max(80, "Name is too long (80 max).");

export const designSchema = z
  .object({
    fg: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default("#1c1917"),
    bg: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default("#ffffff"),
    shape: z.enum(["square", "rounded", "dot"]).default("square"),
    eye: z.enum(["square", "rounded", "circle"]).optional(),
    frame: z.enum(["none", "border", "banner"]).optional(),
    caption: z
      .string()
      .trim()
      .max(CAPTION_MAX, "Captions can be 32 characters.")
      .regex(CAPTION_PATTERN, "Use ordinary letters, numbers and punctuation.")
      .optional(),
    logo: z
      .object({
        path: z.string().regex(LOGO_PATH_PATTERN),
        size: z.number().int().min(LOGO_SIZE_MIN).max(LOGO_SIZE_MAX),
        pad: z.number().int().min(LOGO_PAD_MIN).max(LOGO_PAD_MAX),
      })
      .optional(),
  })
  .transform((d) => {
    const branding = normalizeBranding(d);
    return { fg: d.fg, bg: d.bg, shape: d.shape, ...branding };
  });

export type QRDesign = z.infer<typeof designSchema>;

/** Read a design from the create/edit form. Empty fields are treated as unset. */
export function designFromForm(form: FormData): QRDesign {
  return designSchema.parse({
    fg: form.get("fg") || undefined,
    bg: form.get("bg") || undefined,
    shape: form.get("shape") || undefined,
    eye: form.get("eye") || undefined,
    frame: form.get("frame") || undefined,
    caption: form.get("caption") || undefined,
    logo: form.get("logo_path")
      ? {
          path: String(form.get("logo_path")),
          size: Number(form.get("logo_size") || LOGO_SIZE_DEFAULT),
          pad: Number(form.get("logo_pad") || LOGO_PAD_DEFAULT),
        }
      : undefined,
  });
}
