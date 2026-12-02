import { describe, expect, it } from "vitest";
import {
  prefillDestinationUrl,
  qrPrefillPath,
  shortLinkPrefillPath,
} from "../prefill-url";

describe("prefillDestinationUrl", () => {
  it("accepts a normal https URL and returns the canonical form", () => {
    expect(prefillDestinationUrl("https://example.com/menu")).toBe(
      "https://example.com/menu",
    );
  });

  it("accepts a bare hostname by adding https", () => {
    expect(prefillDestinationUrl("example.com/menu")).toBe(
      "https://example.com/menu",
    );
  });

  it("uses the first value when Next passes an array", () => {
    expect(
      prefillDestinationUrl(["https://example.com/a", "https://evil.example/b"]),
    ).toBe("https://example.com/a");
  });

  it.each([
    undefined,
    null,
    "",
    "   ",
    "javascript:alert(1)",
    "data:text/html,x",
    "file:///etc/passwd",
    "ftp://example.com",
    "http://localhost/x",
    "http://127.0.0.1/x",
    "http://169.254.169.254/latest/meta-data",
    "https://user:pass@example.com",
    "not a url",
  ])("ignores unsafe or empty input: %s", (bad) => {
    expect(prefillDestinationUrl(bad)).toBeNull();
  });
});

describe("prefill path builders", () => {
  it("builds an encoded generator link", () => {
    expect(qrPrefillPath("https://example.com/menu?x=1")).toBe(
      "/qr-code-generator?url=https%3A%2F%2Fexample.com%2Fmenu%3Fx%3D1",
    );
  });

  it("builds a homepage short-link prefill that only sets the form", () => {
    expect(shortLinkPrefillPath("https://example.com/menu")).toBe(
      "/?url=https%3A%2F%2Fexample.com%2Fmenu#short-link",
    );
  });

  it("returns null instead of a path for a rejected destination", () => {
    expect(qrPrefillPath("javascript:alert(1)")).toBeNull();
    expect(shortLinkPrefillPath("http://127.0.0.1/x")).toBeNull();
  });
});
