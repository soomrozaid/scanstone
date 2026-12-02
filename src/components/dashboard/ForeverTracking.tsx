"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ForeverVariant } from "@/lib/forever-code";

function report(name: string, variant: ForeverVariant, path: string) {
  try {
    void fetch("/api/events/forever", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, variant, path }),
      keepalive: true,
    });
  } catch {
    // Metrics must never get in the way.
  }
}

/** Reports one view of the limit screen. Renders nothing. */
export function ForeverViewBeacon({
  variant,
  path,
}: {
  variant: ForeverVariant;
  path: string;
}) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    report("forever_limit_view", variant, path);
  }, [variant, path]);
  return null;
}

/** The quiet Pro link. Reports the click, then follows the link as normal. */
export function ForeverProLink({
  variant,
  path,
  className,
  children,
}: {
  variant: ForeverVariant;
  path: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href="/account#upgrade"
      className={className}
      onClick={() => report("pro_checkout_from_limit_click", variant, path)}
    >
      {children}
    </Link>
  );
}
