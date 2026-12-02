import { describe, expect, it } from "vitest";
import { generateKeyPairSync, verify, type KeyObject } from "node:crypto";
import { buildCdpJwt } from "@/lib/x402/cdp-jwt";

function decode(jwt: string) {
  const [h, p, s] = jwt.split(".") as [string, string, string];
  return {
    header: JSON.parse(Buffer.from(h, "base64url").toString()),
    claims: JSON.parse(Buffer.from(p, "base64url").toString()),
    input: `${h}.${p}`,
    signature: Buffer.from(s, "base64url"),
  };
}

const args = {
  keyId: "key-123",
  method: "POST",
  host: "api.cdp.coinbase.com",
  path: "/platform/v2/x402/verify",
  now: 1_800_000_000,
};

describe("buildCdpJwt", () => {
  it("signs with an Ed25519 key (base64, 64 bytes) and binds the request in uris", () => {
    const { publicKey, privateKey } = generateKeyPairSync("ed25519");
    const jwk = privateKey.export({ format: "jwk" });
    const secret = Buffer.concat([
      Buffer.from(jwk.d!, "base64url"),
      Buffer.from(jwk.x!, "base64url"),
    ]).toString("base64");

    const jwt = buildCdpJwt({ ...args, keySecret: secret });
    const { header, claims, input, signature } = decode(jwt);

    expect(header).toMatchObject({ alg: "EdDSA", typ: "JWT", kid: "key-123" });
    expect(header.nonce).toMatch(/^[0-9a-f]{32}$/);
    expect(claims).toEqual({
      sub: "key-123",
      iss: "cdp",
      iat: 1_800_000_000,
      nbf: 1_800_000_000,
      exp: 1_800_000_120,
      uris: ["POST api.cdp.coinbase.com/platform/v2/x402/verify"],
    });
    expect(
      verify(null, Buffer.from(input), publicKey as KeyObject, signature),
    ).toBe(true);
  });

  it("signs with an ES256 PEM key, including one stored with \\n escapes", () => {
    const { publicKey, privateKey } = generateKeyPairSync("ec", {
      namedCurve: "P-256",
    });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

    for (const secret of [pem, pem.trim().replace(/\n/g, "\\n")]) {
      const jwt = buildCdpJwt({ ...args, keySecret: secret });
      const { header, input, signature } = decode(jwt);
      expect(header.alg).toBe("ES256");
      expect(signature.length).toBe(64);
      expect(
        verify(
          "sha256",
          Buffer.from(input),
          { key: publicKey, dsaEncoding: "ieee-p1363" },
          signature,
        ),
      ).toBe(true);
    }
  });

  it("uses a fresh nonce each time and rejects an unusable secret", () => {
    const { privateKey } = generateKeyPairSync("ed25519");
    const jwk = privateKey.export({ format: "jwk" });
    const secret = Buffer.concat([
      Buffer.from(jwk.d!, "base64url"),
      Buffer.from(jwk.x!, "base64url"),
    ]).toString("base64");
    expect(
      decode(buildCdpJwt({ ...args, keySecret: secret })).header.nonce,
    ).not.toBe(
      decode(buildCdpJwt({ ...args, keySecret: secret })).header.nonce,
    );
    expect(() => buildCdpJwt({ ...args, keySecret: "not-a-key" })).toThrow(
      /CDP_API_KEY_SECRET/,
    );
  });
});
