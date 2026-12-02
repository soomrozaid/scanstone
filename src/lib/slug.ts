/**
 * Short-slug generator for redirect URLs. Unambiguous alphabet (no 0/O, 1/l/I)
 * to stay phone-typeable from print. 8 chars of 31-symbol alphabet ≈ 8.5e11
 * combinations — collision retry handled at insert time via unique index.
 */
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

export function generateSlug(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

export const SLUG_PATTERN = /^[23456789abcdefghjkmnpqrstuvwxyz]{4,16}$/;

export const SLUG_MIN = 4;
export const SLUG_MAX = 16;

/**
 * Words nobody may take as a custom ending. They are site routes (a short
 * domain resolves slugs before pages, so a taken "terms" would hide the
 * page there), sensitive words, and names that make a short link look like
 * it belongs to someone else. Many contain letters the slug alphabet
 * excludes (i, l, o) and could never be saved anyway; they stay here so the
 * list still holds if the alphabet ever grows.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // Site routes and app areas
  "about", "account", "accounts", "admin", "administrator", "ai", "api",
  "app", "assets", "auth", "billing", "blog", "callback", "checkout",
  "claim", "code", "codes", "contact", "dashboard", "demo", "docs", "download",
  "downloads", "feedback", "free", "guest", "health", "help", "home", "index",
  "legal", "link", "links", "login", "logout", "mcp", "new", "next", "oauth",
  "pricing", "privacy", "pro", "public", "qr", "register", "root", "robots",
  "settings", "shorten", "signin", "signout", "signup", "sitemap", "static",
  "status", "stripe", "support", "terms", "upgrade", "url", "webhook",
  "webhooks", "well", "wellknown", "www",
  // Our own name
  "scanstone", "scst", "scanstoneqr", "scstone",
  // Words that make a link look official or safe
  "official", "secure", "security", "verify", "verified", "service",
  "update", "reset", "password", "payment", "payments", "invoice", "refund",
  "bank", "banking", "wallet",
  // Large brands that are often impersonated
  "google", "gmail", "apple", "icloud", "microsoft", "outlook", "amazon",
  "paypal", "netflix", "facebook", "instagram", "whatsapp", "twitter",
  "tiktok", "youtube", "linkedin", "dropbox", "adobe", "canada", "cra",
  "interac", "rbc", "td",
]);

export type CustomSlugResult =
  | { ok: true; slug: string | null }
  | { ok: false; error: string };

/** Shown under the field. Keep in step with the checks below. */
export const CUSTOM_SLUG_HINT =
  "Optional. 4 to 16 lowercase letters and numbers, with no 0, 1, i, l or o (they are easy to misread when printed). Example: menu. Leave it blank for a random ending. Endings can't be changed later, and a deleted ending can be taken by someone else.";

/**
 * Validates an optional custom ending. A blank value is fine and means
 * "generate a random one". Input is lowercased and trimmed first, and a
 * pasted "scst.one/menu" is accepted as "menu".
 * The pattern matches the qr_codes.slug check constraint exactly, so a value
 * that passes here is never rejected by the database for its shape.
 */
export function validateCustomSlug(raw: unknown): CustomSlugResult {
  let value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (value.includes("/")) value = value.slice(value.lastIndexOf("/") + 1);
  if (value === "") return { ok: true, slug: null };

  if (value.length < SLUG_MIN) {
    return {
      ok: false,
      error: `Link endings need at least ${SLUG_MIN} characters. Try adding a word or a number.`,
    };
  }
  if (value.length > SLUG_MAX) {
    return {
      ok: false,
      error: `Link endings can be up to ${SLUG_MAX} characters. Yours is ${value.length}.`,
    };
  }
  if (/[^a-z0-9]/.test(value)) {
    return {
      ok: false,
      error:
        "Use lowercase letters and numbers only, with no spaces, dashes or symbols.",
    };
  }
  const banned = [...new Set(value.match(/[01ilo]/g) ?? [])];
  if (banned.length > 0) {
    return {
      ok: false,
      error: `Link endings can't use ${banned.map((c) => `"${c}"`).join(", ")}. Scanstone skips 0, 1, i, l and o because they look alike on a printed code. Try a different spelling.`,
    };
  }
  if (!SLUG_PATTERN.test(value)) {
    return {
      ok: false,
      error: "That ending isn't allowed. Use 4 to 16 lowercase letters and numbers.",
    };
  }
  if (RESERVED_SLUGS.has(value)) {
    return {
      ok: false,
      error: `"${value}" is kept for Scanstone. Pick something else, like your business name plus a word.`,
    };
  }
  return { ok: true, slug: value };
}

export const CUSTOM_SLUG_PRO_ERROR =
  "Custom link endings are part of Pro. Upgrade to choose an ending like scst.one/menu, or leave the box blank for a random one. Your existing links keep working either way.";

/** Shown under the locked field on Free. */
export const CUSTOM_SLUG_PRO_HINT =
  "Custom endings like scst.one/menu are part of Pro. Free links get a random 8 character ending.";

/**
 * Creation entitlement only. A blank slug (random ending) is always allowed.
 * Never use this to decide whether an already-saved slug still redirects.
 */
export function customSlugAllowed(
  canChoose: boolean,
  slug: string | null,
): boolean {
  return slug === null || canChoose;
}
