import {
  createPrivateKey,
  randomBytes,
  sign,
  type KeyObject,
} from "node:crypto";

/**
 * Bearer token for the Coinbase Developer Platform REST API, built with
 * node:crypto so no SDK is needed. Matches the CDP SDK's generateJwt:
 * claims sub/iss/uris, header kid/nonce, 120 second life, ES256 (PEM key) or
 * EdDSA (base64 64-byte Ed25519 key). Docs:
 * https://docs.cdp.coinbase.com/api-reference/v2/authentication
 */
const b64url = (input: Buffer | string) =>
  Buffer.from(input).toString("base64url");

function loadKey(secret: string): { key: KeyObject; alg: "ES256" | "EdDSA" } {
  const pem = secret.replace(/\\n/g, "\n");
  if (pem.includes("BEGIN")) {
    return { key: createPrivateKey(pem), alg: "ES256" };
  }
  const raw = Buffer.from(secret, "base64");
  if (raw.length !== 64) {
    throw new Error(
      "CDP_API_KEY_SECRET must be a PEM EC key or a base64 Ed25519 key",
    );
  }
  const seed = raw.subarray(0, 32);
  const pub = raw.subarray(32);
  const key = createPrivateKey({
    key: { kty: "OKP", crv: "Ed25519", d: b64url(seed), x: b64url(pub) },
    format: "jwk",
  });
  return { key, alg: "EdDSA" };
}

export function buildCdpJwt(opts: {
  keyId: string;
  keySecret: string;
  method: string;
  host: string;
  path: string;
  now?: number;
  expiresIn?: number;
}): string {
  const { key, alg } = loadKey(opts.keySecret);
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const header = {
    alg,
    typ: "JWT",
    kid: opts.keyId,
    nonce: randomBytes(16).toString("hex"),
  };
  const claims = {
    sub: opts.keyId,
    iss: "cdp",
    iat: now,
    nbf: now,
    exp: now + (opts.expiresIn ?? 120),
    uris: [`${opts.method} ${opts.host}${opts.path}`],
  };
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const signature =
    alg === "ES256"
      ? sign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" })
      : sign(null, Buffer.from(input), key);
  return `${input}.${b64url(signature)}`;
}
