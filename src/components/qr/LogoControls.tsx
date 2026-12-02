"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { discardLogo, uploadLogo } from "@/app/(app)/dashboard/actions";
import { rasterizeLogo, LOGO_PICK_TYPES } from "@/components/qr/logo-raster";
import {
  clampLogo,
  LOGO_PAD_MAX,
  LOGO_PAD_MIN,
  LOGO_SIZE_MAX,
  LOGO_SIZE_MIN,
} from "@/lib/qr/logo";
import type { QRDesign } from "@/lib/validate";

export interface LogoLayout {
  size: number;
  pad: number;
}

/**
 * Center logo controls. Pro accounts upload (the file is rasterized to a PNG
 * here, then stored privately); Free accounts can pick an image to see it on
 * the code, but nothing is uploaded or saved. A downgraded account keeps its
 * saved logo and can remove it, but can't swap or resize it.
 */
export function LogoControls({
  design,
  onChange,
  isPro,
  logoHref,
  onLogoHref,
  layout,
  onLayout,
  savedPath,
}: {
  design: QRDesign;
  onChange: (d: QRDesign) => void;
  isPro: boolean;
  logoHref: string | null;
  onLogoHref: (href: string | null) => void;
  layout: LogoLayout;
  onLayout: (l: LogoLayout) => void;
  /** The logo path already saved on this code, if any. */
  savedPath?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const saved = design.logo;
  const previewOnly = !!logoHref && !saved;
  const locked = !isPro && !!saved;

  function setLayout(next: LogoLayout) {
    const c = clampLogo(next.size, next.pad);
    onLayout(c);
    if (saved && isPro) onChange({ ...design, logo: { ...saved, ...c } });
  }

  async function dropUnsaved(path: string | undefined) {
    if (path && path !== savedPath) await discardLogo(path).catch(() => {});
  }

  async function onPick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const { blob, dataUri } = await rasterizeLogo(file);
      if (!isPro) {
        onLogoHref(dataUri);
        return;
      }
      const fd = new FormData();
      fd.set("file", new File([blob], "logo.png", { type: "image/png" }));
      const res = await uploadLogo(fd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const previous = saved?.path;
      onLogoHref(dataUri);
      onChange({ ...design, logo: { path: res.path, ...layout } });
      await dropUnsaved(previous);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't use that image.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function onRemove() {
    setError(null);
    const path = saved?.path;
    onLogoHref(null);
    onChange({ ...design, logo: undefined });
    await dropUnsaved(path);
  }

  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">
        Center logo{" "}
        <span className="ml-1 rounded-full border border-line px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-ink-faint">
          Pro
        </span>
      </legend>

      <div className="flex flex-wrap items-center gap-3">
        {logoHref ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoHref}
            alt="Your center logo"
            width={44}
            height={44}
            className="h-11 w-11 rounded border border-line bg-white object-contain"
          />
        ) : null}
        <label
          className={`inline-flex cursor-pointer items-center rounded-md border border-line px-3.5 py-1.5 text-sm text-ink-soft hover:border-ink-faint ${
            busy || locked ? "pointer-events-none opacity-50" : ""
          }`}
        >
          {busy ? "Working…" : logoHref ? "Replace logo" : "Add logo"}
          <input
            ref={input}
            type="file"
            accept={LOGO_PICK_TYPES.join(",")}
            className="sr-only"
            disabled={busy || locked}
            onChange={(e) => onPick(e.target.files?.[0])}
          />
        </label>
        {logoHref ? (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-md border border-line px-3.5 py-1.5 text-sm text-ink-soft hover:border-ink-faint"
          >
            Remove
          </button>
        ) : null}
      </div>

      {logoHref ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-ink-soft">
            Size ({layout.size}%)
            <input
              type="range"
              min={LOGO_SIZE_MIN}
              max={LOGO_SIZE_MAX}
              step={1}
              value={layout.size}
              disabled={locked}
              onChange={(e) => setLayout({ ...layout, size: Number(e.target.value) })}
              className="mt-1 block w-full"
            />
          </label>
          <label className="text-xs text-ink-soft">
            Padding ({layout.pad}%)
            <input
              type="range"
              min={LOGO_PAD_MIN}
              max={LOGO_PAD_MAX}
              step={1}
              value={layout.pad}
              disabled={locked}
              onChange={(e) => setLayout({ ...layout, pad: Number(e.target.value) })}
              className="mt-1 block w-full"
            />
          </label>
        </div>
      ) : null}

      <p className="mt-2 text-xs text-ink-faint">
        PNG, JPEG, WebP or SVG. We make it a small PNG, put it on a clean
        backing box and rebuild the code at the highest error correction, so
        it still scans. Test a printed copy before you print many.
      </p>

      {previewOnly ? (
        <p role="status" className="mt-2 text-sm text-ink-soft">
          This is a preview. Center logos are part of Pro, so it won&apos;t be saved
          or downloaded.{" "}
          <Link href="/account#upgrade" className="text-verdigris-deep underline underline-offset-2">
            Upgrade to keep it on this code
          </Link>
          . Colors, shapes and SVG stay free.
        </p>
      ) : null}
      {locked ? (
        <p role="status" className="mt-2 text-sm text-ink-soft">
          Your saved logo stays on this code and in every download. Changing it
          needs Pro.{" "}
          <Link href="/account#upgrade" className="text-verdigris-deep underline underline-offset-2">
            Upgrade
          </Link>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
