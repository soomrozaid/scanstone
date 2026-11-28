import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "../../AuthShell";
import { Button } from "@/components/ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { decideAuthorization } from "./actions";

export const metadata: Metadata = {
  title: "Connect an app to Scanstone",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

const ID = /^[A-Za-z0-9_-]{8,200}$/;

const SCOPE_LABELS: Record<string, string> = {
  openid: "Confirm who you are",
  email: "See your email address",
  profile: "See your basic profile",
  phone: "See your phone number",
};

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<{ authorization_id?: string; error?: string }>;
}) {
  const params = await searchParams;
  const authorizationId = params.authorization_id ?? "";

  if (!ID.test(authorizationId)) {
    return (
      <AuthShell title="Something went wrong" subtitle="This sign-in request is missing or broken. Start again from the app you were connecting.">
        <p className="text-sm text-ink-soft">No changes were made to your account.</p>
      </AuthShell>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/oauth/consent?authorization_id=${authorizationId}`)}`);
  }

  const { data: details, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
  if (error || !details) {
    return (
      <AuthShell title="This request expired" subtitle="Start the connection again from the app you were using.">
        <p className="text-sm text-ink-soft">No changes were made to your account.</p>
      </AuthShell>
    );
  }
  if (!("authorization_id" in details)) {
    // Already approved before: Supabase hands back the redirect straight away.
    redirect(details.redirect_url);
  }

  const clientName = details.client?.name || "An app";
  const scopes = (details.scope ?? "").split(" ").filter(Boolean);
  let redirectHost = "";
  try {
    redirectHost = new URL(details.redirect_uri ?? "").host;
  } catch {
    redirectHost = "";
  }

  return (
    <AuthShell
      title={`Connect ${clientName}?`}
      subtitle={`Signed in as ${user.email ?? "your Scanstone account"}.`}
    >
      {params.error === "decision" ? (
        <p role="alert" className="mb-4 text-sm text-danger">
          That didn&apos;t go through. Try again.
        </p>
      ) : null}
      <p className="text-sm text-ink-soft">{clientName} will be able to:</p>
      <ul className="mt-3 space-y-2 text-sm">
        <li>Create QR codes and short links in your account</li>
        <li>List your codes and read their scan stats</li>
        <li>Change where your codes point, when you ask it to</li>
        {scopes
          .filter((s) => SCOPE_LABELS[s])
          .map((s) => (
            <li key={s}>{SCOPE_LABELS[s]}</li>
          ))}
      </ul>
      <p className="mt-4 text-xs text-ink-faint">
        It can&apos;t see your password or billing details, and it can&apos;t delete your account.
        {redirectHost ? ` After you choose, you go back to ${redirectHost}.` : ""} You can
        disconnect it at any time from the app.
      </p>
      <form action={decideAuthorization} className="mt-6 flex gap-3">
        <input type="hidden" name="authorization_id" value={authorizationId} />
        <Button type="submit" name="decision" value="approve" variant="accent" className="flex-1">
          Allow
        </Button>
        <Button type="submit" name="decision" value="deny" variant="ghost" className="flex-1">
          Deny
        </Button>
      </form>
    </AuthShell>
  );
}
