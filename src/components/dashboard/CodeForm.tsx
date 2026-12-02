"use client";

import { useActionState, useMemo, useState } from "react";
import {
  createCode,
  updateCode,
  type CodeActionState,
} from "@/app/(app)/dashboard/actions";
import { CustomSlugField } from "@/components/dashboard/CustomSlugField";
import { LimitLink } from "@/components/dashboard/LimitLink";
import { Button, Input, Label, FieldError, Card } from "@/components/ui";
import { QRPreview } from "@/components/qr/QRPreview";
import { DesignControls } from "@/components/qr/DesignControls";
import { LogoControls, type LogoLayout } from "@/components/qr/LogoControls";
import { LOGO_PAD_DEFAULT, LOGO_SIZE_DEFAULT } from "@/lib/qr/logo";
import { getShortUrl } from "@/lib/short-url";
import type { QRDesign } from "@/lib/validate";

const DEFAULT_DESIGN: QRDesign = {
  fg: "#1c1917",
  bg: "#ffffff",
  shape: "square",
};

export function CodeForm({
  mode,
  initial,
  initialDestination = "",
  readOnly = false,
  isPro = false,
  initialLogoHref = null,
}: {
  mode: "create" | "edit";
  readOnly?: boolean;
  isPro?: boolean;
  /** The saved logo as a PNG data URI, read on the server. */
  initialLogoHref?: string | null;
  initial?: {
    id: string;
    name: string;
    destination_url: string;
    design: QRDesign;
    slug: string;
  };
  initialDestination?: string;
}) {
  const [design, setDesign] = useState<QRDesign>(
    initial?.design ?? DEFAULT_DESIGN,
  );
  const [logoHref, setLogoHref] = useState<string | null>(initialLogoHref);
  const [layout, setLayout] = useState<LogoLayout>({
    size: initial?.design.logo?.size ?? LOGO_SIZE_DEFAULT,
    pad: initial?.design.logo?.pad ?? LOGO_PAD_DEFAULT,
  });
  const [state, action, pending] = useActionState<CodeActionState, FormData>(
    mode === "create" ? createCode : updateCode,
    null,
  );

  // Preview target: real slug when editing, a representative one when creating.
  const previewData = getShortUrl(initial?.slug ?? "yourcode1");
  // A Free account's preview shows the picked logo; only Pro's is in `design`.
  const previewOptions = useMemo(() => {
    const { logo, ...rest } = design;
    const l = logo ?? layout;
    return logoHref
      ? { ...rest, logoImage: { href: logoHref, size: l.size, pad: l.pad } }
      : rest;
  }, [design, logoHref, layout]);

  return (
    <form action={action} className="grid gap-8 md:grid-cols-[1fr_300px]">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="fg" value={design.fg} />
      <input type="hidden" name="bg" value={design.bg} />
      <input type="hidden" name="shape" value={design.shape} />
      {design.eye ? <input type="hidden" name="eye" value={design.eye} /> : null}
      {design.frame ? <input type="hidden" name="frame" value={design.frame} /> : null}
      {design.caption ? (
        <input type="hidden" name="caption" value={design.caption} />
      ) : null}
      {design.logo ? (
        <>
          <input type="hidden" name="logo_path" value={design.logo.path} />
          <input type="hidden" name="logo_size" value={design.logo.size} />
          <input type="hidden" name="logo_pad" value={design.logo.pad} />
        </>
      ) : null}

      <div className="space-y-6">
        <div>
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            defaultValue={initial?.name}
            placeholder="Spring menu, table tents"
            maxLength={80}
            required
          />
          <p className="mt-1.5 text-xs text-ink-faint">Only you see this.</p>
        </div>

        <div>
          <Label htmlFor="destination_url">Destination URL</Label>
          <Input
            id="destination_url"
            name="destination_url"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            defaultValue={initial?.destination_url || initialDestination}
            placeholder="example.com/menu"
            required
          />
          <p className="mt-1.5 text-xs text-ink-faint">
            Where visitors land. Change it any time. The short URL and printed
            code stay valid.
          </p>
        </div>

        {mode === "create" ? <CustomSlugField isPro={isPro} /> : null}

        <DesignControls
          design={design}
          onChange={setDesign}
          branding
          isPro={isPro}
        />

        <LogoControls
          design={design}
          onChange={setDesign}
          isPro={isPro}
          logoHref={logoHref}
          onLogoHref={setLogoHref}
          layout={layout}
          onLayout={setLayout}
          savedPath={initial?.design.logo?.path}
        />

        {readOnly ? (
          <p role="status" className="text-sm text-ink-soft">
            This destination is read-only until you delete a code or upgrade.
            The link itself keeps working.
          </p>
        ) : null}
        <FieldError>{state?.error}</FieldError>
        <LimitLink href={state?.limitHref} />
        {state?.ok && !pending ? (
          <p role="status" className="text-sm text-verdigris-deep">
            Saved. Visitors now land on the new destination.
          </p>
        ) : null}

        <Button type="submit" disabled={pending || readOnly}>
          {pending
            ? mode === "create"
              ? "Carving…"
              : "Saving…"
            : mode === "create"
              ? "Create code"
              : "Save changes"}
        </Button>
      </div>

      <div>
        <Card className="p-4">
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">
            Preview
          </p>
          <QRPreview data={previewData} options={previewOptions} />
          {mode === "create" ? (
            <p className="mt-3 text-xs leading-relaxed text-ink-faint">
              Your code gets its own permanent short address when you create it.
            </p>
          ) : (
            <p className="mt-3 break-all font-mono text-xs text-ink-soft">
              {previewData.replace(/^https?:\/\//, "")}
            </p>
          )}
        </Card>
      </div>
    </form>
  );
}
