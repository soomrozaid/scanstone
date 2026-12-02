import "server-only";
import { log } from "@/lib/log";

/**
 * Google Web Risk lookup for new destinations. Off unless WEB_RISK_API_KEY is
 * set, so the rest of creation works the same without a GCP key.
 * https://cloud.google.com/web-risk/docs/lookup-api
 */
const THREAT_TYPES = ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"];
const TIMEOUT_MS = 2500;

export type WebRiskVerdict =
  | { status: "skipped" }
  | { status: "safe" }
  | { status: "unsafe"; threats: string[] }
  | { status: "error" };

export function webRiskEnabled(): boolean {
  return Boolean(process.env.WEB_RISK_API_KEY);
}

export async function checkWebRisk(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<WebRiskVerdict> {
  const key = process.env.WEB_RISK_API_KEY;
  if (!key) return { status: "skipped" };
  const params = new URLSearchParams();
  for (const t of THREAT_TYPES) params.append("threatTypes", t);
  params.set("uri", url);
  params.set("key", key);
  try {
    const res = await fetchImpl(
      `https://webrisk.googleapis.com/v1/uris:search?${params.toString()}`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!res.ok) {
      log("warn", "web_risk_http_error", { status: res.status });
      return { status: "error" };
    }
    const body = (await res.json()) as { threat?: { threatTypes?: string[] } };
    const threats = body.threat?.threatTypes ?? [];
    return threats.length ? { status: "unsafe", threats } : { status: "safe" };
  } catch (error) {
    log("warn", "web_risk_failed", { error: String(error) });
    return { status: "error" };
  }
}
