import { renderQRPng } from "@/lib/qr/png";
import { renderQRSvg } from "@/lib/qr/svg";
import { SLUG_PATTERN } from "@/lib/slug";
import { getShortUrl } from "@/lib/short-url";

/**
 * QR image for a Scanstone short link: /api/qr/<slug>.png or /api/qr/<slug>.svg.
 * It only ever encodes our own short URL, so it can't be used to make codes
 * for arbitrary content. No database read: the redirect decides where it goes.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const match = /^([a-z0-9]+)\.(png|svg)$/.exec(file);
  if (!match || !SLUG_PATTERN.test(match[1]!)) {
    return new Response("Not found", { status: 404 });
  }
  const [, slug, format] = match;
  const data = getShortUrl(slug!);
  const search = new URL(request.url).searchParams;
  const download = search.has("download");
  const color = (v: string | null) => (v && /^[0-9a-fA-F]{6}$/.test(v) ? `#${v}` : undefined);
  const design = { fg: color(search.get("fg")), bg: color(search.get("bg")) };
  const headers: Record<string, string> = {
    "cache-control": "public, max-age=86400, immutable",
    "x-robots-tag": "noindex",
  };
  if (download) headers["content-disposition"] = `attachment; filename="scanstone-${slug}.${format}"`;
  if (format === "svg") {
    return new Response(renderQRSvg(data, design), {
      headers: { ...headers, "content-type": "image/svg+xml" },
    });
  }
  const png = renderQRPng(data, { ...design, scale: 16 });
  return new Response(new Uint8Array(png), { headers: { ...headers, "content-type": "image/png" } });
}
