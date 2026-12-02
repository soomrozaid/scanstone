import type { Metadata } from "next";
import { Button, ButtonLink, Card } from "@/components/ui";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";
import { isValidClaimToken, unclaimedCodesForToken } from "@/lib/mcp/agent-codes";
import { claimCodes } from "./actions";

export const metadata: Metadata = {
  title: "Save your codes",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const codes = isValidClaimToken(token)
    ? await unclaimedCodesForToken(createSupabaseAdminClient(), token)
    : [];
  const user = codes.length ? await getUser() : null;
  const next = encodeURIComponent(`/claim/${token}`);

  if (!codes.length) {
    return (
      <main id="main" className="mx-auto max-w-lg px-4 py-20 text-center sm:px-6">
        <h1 className="engraved text-3xl font-semibold">Nothing left to save here</h1>
        <p className="mt-4 leading-relaxed text-ink-soft">
          These codes were already saved to an account, or the link is not right. If you saved
          them, they are in your dashboard.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/dashboard" variant="accent">
            Go to your dashboard
          </ButtonLink>
        </div>
      </main>
    );
  }

  const plural = codes.length === 1 ? "code" : "codes";

  return (
    <main id="main" className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <p className="eyebrow">Made with an AI assistant</p>
      <h1 className="engraved mt-3 text-3xl font-semibold">
        Save your {codes.length} {plural} to Scanstone
      </h1>
      <p className="mt-4 leading-relaxed text-ink-soft">
        Your assistant made {codes.length === 1 ? "this" : "these"} without an account.{" "}
        {codes.length === 1 ? "It works" : "They work"} now. Save {codes.length === 1 ? "it" : "them"} to
        a free account to keep {codes.length === 1 ? "it" : "them"}, see scans and change where{" "}
        {codes.length === 1 ? "it points" : "they point"} later. The short links and printed codes stay
        exactly the same.
      </p>

      <Card className="mt-8 divide-y divide-line p-0">
        {codes.map((c) => (
          <div key={c.id} className="p-4 text-sm">
            <p className="font-medium">{c.name}</p>
            <p className="mt-1 break-all text-ink-soft">
              {c.shortUrl.replace(/^https?:\/\//, "")} → {c.destination}
            </p>
            <p className="mt-1 text-ink-faint">
              {c.scanCount} {c.scanCount === 1 ? "scan" : "scans"} so far
            </p>
          </div>
        ))}
      </Card>

      {user ? (
        <form action={claimCodes} className="mt-8">
          <input type="hidden" name="token" value={token} />
          <p className="mb-3 text-sm text-ink-soft">Signed in as {user.email}.</p>
          <Button type="submit" variant="accent">
            Save {codes.length === 1 ? "it" : "them"} to my account
          </Button>
        </form>
      ) : (
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={`/signup?next=${next}`} variant="accent">
            Create a free account
          </ButtonLink>
          <ButtonLink href={`/login?next=${next}`} variant="ghost">
            I have an account
          </ButtonLink>
        </div>
      )}
    </main>
  );
}
