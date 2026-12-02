"use client";

import { useId, useState } from "react";
import { Input, Label } from "@/components/ui";
import { CUSTOM_SLUG_HINT, SLUG_MAX } from "@/lib/slug";
import { getShortUrl } from "@/lib/short-url";

/** Optional "link ending" input for new codes and short URLs. */
export function CustomSlugField() {
  const id = useId();
  // Controlled so a rejected ending stays in the box for the next try.
  const [value, setValue] = useState("");
  const hintId = `${id}-hint`;
  const prefix = getShortUrl("").replace(/^https?:\/\//, "");
  return (
    <div>
      <Label htmlFor={id}>Custom ending (optional)</Label>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="shrink-0 font-mono text-sm text-ink-soft"
        >
          {prefix}
        </span>
        <Input
          id={id}
          name="slug"
          placeholder="menu"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={SLUG_MAX + 20}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          aria-describedby={hintId}
        />
      </div>
      <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-ink-faint">
        {CUSTOM_SLUG_HINT}
      </p>
    </div>
  );
}
