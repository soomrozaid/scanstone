import Link from "next/link";
import { Button, Card } from "@/components/ui";
import {
  FOREVER_COPY,
  foreverCappedBody,
  foreverCreateBody,
  foreverEditBody,
  type ForeverReturn,
} from "@/lib/forever-code";
import { foreverReturnPath } from "@/lib/forever-code";
import {
  ForeverProLink,
  ForeverViewBeacon,
} from "@/components/dashboard/ForeverTracking";

type Props = {
  variant: "create" | "edit" | "capped";
  used: number;
  extraSlots: number;
  over: number;
  /** The screen the person was on, so Stripe sends them back to it. */
  from: ForeverReturn;
};

function fromValue(from: ForeverReturn): string {
  return from.kind === "edit" ? `edit:${from.id}` : from.kind;
}

/**
 * The focused limit screen for the one-time Forever code test. One offer, one
 * button, one quiet Pro line. No plan table.
 */
export function ForeverOffer({ variant, used, extraSlots, over, from }: Props) {
  const path = foreverReturnPath(from);
  const title =
    variant === "create"
      ? FOREVER_COPY.createTitle
      : variant === "edit"
        ? FOREVER_COPY.editTitle
        : FOREVER_COPY.cappedTitle;
  const body =
    variant === "create"
      ? foreverCreateBody(used, extraSlots)
      : variant === "edit"
        ? foreverEditBody(over)
        : foreverCappedBody(used);

  return (
    <div data-testid="forever-offer">
    <Card className="mx-auto max-w-xl p-6">
      <ForeverViewBeacon variant={variant} path={path} />
      <h2 className="engraved text-2xl font-semibold">{title}</h2>
      <p className="mt-3 text-sm leading-relaxed text-ink-soft">{body}</p>

      {variant === "capped" ? (
        <div className="mt-5">
          <ForeverProLink
            variant="capped"
            path={path}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-verdigris-deep bg-verdigris px-4 py-2 text-sm font-medium tracking-wide text-paper hover:bg-verdigris-deep"
          >
            {FOREVER_COPY.cappedButton}
          </ForeverProLink>
        </div>
      ) : (
        <>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            {variant === "edit" ? FOREVER_COPY.editOffer : FOREVER_COPY.offer}
          </p>
          <form action="/api/stripe/forever" method="POST" className="mt-5">
            <input type="hidden" name="from" value={fromValue(from)} />
            <Button type="submit" variant="accent" className="w-full sm:w-auto">
              {FOREVER_COPY.button}
            </Button>
          </form>
          <p className="mt-3 text-xs leading-relaxed text-ink-faint">
            {FOREVER_COPY.refundLine}
          </p>
          <p className="mt-5 text-sm text-ink-soft">
            {FOREVER_COPY.proLead}
            <ForeverProLink variant={variant} path={path} className="underline">
              {FOREVER_COPY.proLink}
            </ForeverProLink>
            {FOREVER_COPY.proTail}
          </p>
        </>
      )}

      <p className="mt-5 text-sm">
        <Link href="/dashboard" className="text-ink-faint underline">
          {FOREVER_COPY.decline}
        </Link>
      </p>
    </Card>
    </div>
  );
}

/** Shown right after Stripe sends the buyer back, before the webhook has landed. */
export function ForeverPending() {
  return (
    <div role="status">
    <Card className="mx-auto max-w-xl border-verdigris/40 bg-verdigris/5 p-6">
      <h2 className="engraved text-xl font-semibold">{FOREVER_COPY.pendingTitle}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        {FOREVER_COPY.pendingBody}
      </p>
    </Card>
    </div>
  );
}

/** Shown above the form once the extra slot is in place. */
export function ForeverReady() {
  return (
    <div role="status">
    <Card className="mb-6 border-verdigris/40 bg-verdigris/5 p-4">
      <p className="text-sm text-verdigris-deep">
        <strong>{FOREVER_COPY.readyTitle}.</strong> {FOREVER_COPY.readyBody}
      </p>
    </Card>
    </div>
  );
}
