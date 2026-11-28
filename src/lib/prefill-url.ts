import { validateDestinationUrl } from "@/lib/validate";

/**
 * Read a `?url=` query value for the public generator and homepage tool.
 * Only a validated http(s) destination is returned, already canonicalized.
 * Invalid, local, credentialed, or non-http values are ignored, so a
 * prefilled link never puts `javascript:` (or similar) into the form.
 * Callers must not create a guest short link from this value on their own.
 */
export function prefillDestinationUrl(
  raw: string | string[] | undefined | null,
): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const result = validateDestinationUrl(trimmed);
  return result.ok ? result.url : null;
}

/** Path for a static QR generator link with the destination already filled in. */
export function qrPrefillPath(destination: string): string | null {
  const url = prefillDestinationUrl(destination);
  if (!url) return null;
  return `/qr-code-generator?url=${encodeURIComponent(url)}`;
}

/**
 * Path for the homepage short-link tab with the destination filled in.
 * This only prefills the form. It does not create a guest link.
 */
export function shortLinkPrefillPath(destination: string): string | null {
  const url = prefillDestinationUrl(destination);
  if (!url) return null;
  return `/?url=${encodeURIComponent(url)}#short-link`;
}
