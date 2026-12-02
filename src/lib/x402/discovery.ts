import { AGENT_NOTICE_VERSION } from "@/lib/mcp/constants";

export const X402_ROUTE_PATH = "/api/x402/qr-code";

export const ROUTE_DESCRIPTION =
  "Create one editable QR code for a web address. The code points to a scst.one short link whose redirect never expires and that counts scans. Returns the short link, QR SVG and PNG, and a claim link to save it to a free Scanstone account.";

export const EXAMPLE_REQUEST = {
  url: "https://example.com/menu",
  name: "Front window menu",
  user_accepted_notice: true,
  notice_version: AGENT_NOTICE_VERSION,
};

const EXAMPLE_RESPONSE = {
  short_url: "https://scst.one/k7x2m9qa",
  slug: "k7x2m9qa",
  destination: "https://example.com/menu",
  qr_svg_url: "https://www.scanstone.ca/api/qr/k7x2m9qa.svg",
  qr_png_url: "https://www.scanstone.ca/api/qr/k7x2m9qa.png",
  claim_url: "https://www.scanstone.ca/claim/<token>",
  redirect_expires: false,
};

/**
 * Bazaar discovery metadata (info + JSON schema), the shape the x402 bazaar
 * extension declares for a JSON POST route. Helps facilitators and catalogues
 * show what to send. The server does not depend on clients echoing it back.
 */
export function bazaarExtension() {
  return {
    bazaar: {
      info: {
        input: {
          type: "http",
          method: "POST",
          bodyType: "json",
          body: EXAMPLE_REQUEST,
        },
        output: { type: "json", example: EXAMPLE_RESPONSE },
      },
      schema: {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        type: "object",
        properties: {
          input: {
            type: "object",
            properties: {
              type: { type: "string", const: "http" },
              method: { type: "string", enum: ["POST", "PUT", "PATCH"] },
              bodyType: { type: "string", enum: ["json", "form-data", "text"] },
              body: {
                type: "object",
                properties: {
                  url: {
                    type: "string",
                    maxLength: 2048,
                    description: "Web address the QR code opens.",
                  },
                  name: { type: "string", maxLength: 80 },
                  foreground: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
                  background: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
                  shape: { type: "string", enum: ["square", "rounded", "dot"] },
                  include_svg_markup: { type: "boolean" },
                  claim_token: { type: "string" },
                  user_accepted_notice: { type: "boolean" },
                  notice_version: {
                    type: "string",
                    const: AGENT_NOTICE_VERSION,
                  },
                },
                required: ["url", "user_accepted_notice", "notice_version"],
              },
            },
            required: ["type", "method", "bodyType", "body"],
            additionalProperties: false,
          },
          output: {
            type: "object",
            properties: {
              type: { type: "string" },
              example: { type: "object" },
            },
            required: ["type"],
          },
        },
        required: ["input"],
      },
    },
  };
}
