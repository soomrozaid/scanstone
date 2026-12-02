"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Input, Label } from "@/components/ui";
import {
  CUSTOM_SLUG_HINT,
  CUSTOM_SLUG_PRO_HINT,
  SLUG_MAX,
} from "@/lib/slug";
import { getShortUrl } from "@/lib/short-url";

/** Optional "link ending" input for new codes and short URLs. */
export function CustomSlugField({ isPro = false }: { isPro?: boolean }) {
  const id = useId();
  const hintId = `${id}-hint`;
  // Controlled so a rejected ending stays in the box for the next try.
  const [value, setValue] = useState("");
  const prefix = getShortUrl("").replace(/^https?:\/\//, "");
  return (
    <div>
      <Label htmlFor={id}>
        Custom ending (optional){" "}
        <span className="ml-1 rounded-full border border-line px-1.5 py-0.5 text-[10px] font-normal normal-case tracking-normal text-ink-faint">
          Pro
        </span>
      </Label>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="shrink-0 font-mono text-sm text-ink-soft"
        >
          {prefix}
        </span>
        <Input
          id={id}
          name={isPro ? "slug" : undefined}
          placeholder="menu"
          value={isPro ? value : ""}
          onChange={(event) => setValue(event.target.value)}
          maxLength={SLUG_MAX + 20}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          disabled={!isPro}
          aria-describedby={hintId}
        />
      </div>
      <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-ink-faint">
        {isPro ? (
          CUSTOM_SLUG_HINT
        ) : (
          <>
            {CUSTOM_SLUG_PRO_HINT}{" "}
            <Link
              href="/account#upgrade"
              className="text-verdigris-deep underline underline-offset-2"
            >
              Upgrade
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
