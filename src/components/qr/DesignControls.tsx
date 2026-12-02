"use client";

import Link from "next/link";
import type { QRDesign } from "@/lib/validate";
import { isScannableCombo } from "@/lib/qr/contrast";
import {
  CAPTION_MAX,
  CAPTION_PRESETS,
  hasBranding,
  implicitEye,
  type FrameStyle,
} from "@/lib/qr/branding";
import type { EyeStyle } from "@/lib/qr/svg";

export const PALETTES: Array<{ name: string; fg: string; bg: string }> = [
  { name: "Iron on paper", fg: "#1c1917", bg: "#ffffff" },
  { name: "Verdigris", fg: "#1f5248", bg: "#f2efe6" },
  { name: "Indigo plate", fg: "#22304a", bg: "#f4f2ec" },
  { name: "Oxblood", fg: "#5c2320", bg: "#f5efe4" },
  { name: "Slate", fg: "#2f3437", bg: "#eef0ef" },
  { name: "Copper etch", fg: "#6b3a16", bg: "#f7f0e3" },
];

const SHAPES: Array<{ id: QRDesign["shape"]; label: string }> = [
  { id: "square", label: "Cut" },
  { id: "rounded", label: "Worn" },
  { id: "dot", label: "Pebble" },
];

const EYES: Array<{ id: EyeStyle; label: string }> = [
  { id: "square", label: "Square" },
  { id: "rounded", label: "Rounded" },
  { id: "circle", label: "Circle" },
];

const FRAMES: Array<{ id: FrameStyle; label: string }> = [
  { id: "none", label: "None" },
  { id: "border", label: "Border" },
  { id: "banner", label: "Banner" },
];

export function DesignControls({
  design,
  onChange,
  branding = false,
  isPro = false,
}: {
  design: QRDesign;
  onChange: (d: QRDesign) => void;
  /** Show frame, caption and eye controls (dashboard builder). */
  branding?: boolean;
  isPro?: boolean;
}) {
  const scannable = isScannableCombo(design.fg, design.bg);
  const selectedEye = design.eye ?? implicitEye(design.shape);
  const showUpgrade = branding && !isPro && hasBranding(design);

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">
          Ink
        </legend>
        <div className="flex flex-wrap gap-2">
          {PALETTES.map((p) => {
            const active = p.fg === design.fg && p.bg === design.bg;
            return (
              <button
                key={p.name}
                type="button"
                title={p.name}
                aria-label={`Palette: ${p.name}`}
                aria-pressed={active}
                onClick={() => onChange({ ...design, fg: p.fg, bg: p.bg })}
                className={`h-9 w-9 rounded-full border-2 transition-transform hover:scale-105 ${
                  active ? "border-verdigris" : "border-line"
                }`}
                style={{
                  background: `linear-gradient(135deg, ${p.fg} 50%, ${p.bg} 50%)`,
                }}
              />
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-4 text-xs text-ink-soft">
          <label className="flex items-center gap-2">
            Ink
            <input
              type="color"
              value={design.fg}
              onChange={(e) => onChange({ ...design, fg: e.target.value })}
              className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent"
              aria-label="Foreground color"
            />
          </label>
          <label className="flex items-center gap-2">
            Paper
            <input
              type="color"
              value={design.bg}
              onChange={(e) => onChange({ ...design, bg: e.target.value })}
              className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent"
              aria-label="Background color"
            />
          </label>
        </div>
        {!scannable ? (
          <p role="alert" className="mt-2 text-xs text-danger">
            Low contrast. Scanners need dark ink on light paper, so adjust the
            colors.
          </p>
        ) : null}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">
          Carving
        </legend>
        <div className="flex gap-2" role="radiogroup" aria-label="Module shape">
          {SHAPES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={design.shape === s.id}
              onClick={() => onChange({ ...design, shape: s.id })}
              className={`rounded-md border px-3.5 py-1.5 text-sm ${
                design.shape === s.id
                  ? "border-verdigris bg-verdigris/10 text-verdigris-deep"
                  : "border-line text-ink-soft hover:border-ink-faint"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>

      {branding ? (
        <>
          <fieldset>
            <legend className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">
              Corners
            </legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Finder corner style">
              {EYES.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  role="radio"
                  aria-checked={selectedEye === e.id}
                  onClick={() =>
                    onChange({
                      ...design,
                      eye: e.id === implicitEye(design.shape) ? undefined : e.id,
                    })
                  }
                  className={`rounded-md border px-3.5 py-1.5 text-sm ${
                    selectedEye === e.id
                      ? "border-verdigris bg-verdigris/10 text-verdigris-deep"
                      : "border-line text-ink-soft hover:border-ink-faint"
                  }`}
                >
                  {e.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-faint">
              The three finder eyes at the corners. Leave them matching the
              modules, or pick a different style.
            </p>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">
              Frame
            </legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Frame">
              {FRAMES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={(design.frame ?? "none") === f.id}
                  onClick={() =>
                    onChange({
                      ...design,
                      frame: f.id === "none" ? undefined : f.id,
                    })
                  }
                  className={`rounded-md border px-3.5 py-1.5 text-sm ${
                    (design.frame ?? "none") === f.id
                      ? "border-verdigris bg-verdigris/10 text-verdigris-deep"
                      : "border-line text-ink-soft hover:border-ink-faint"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <label className="mt-3 block text-xs text-ink-soft" htmlFor="qr-caption">
              Caption
            </label>
            <input
              id="qr-caption"
              type="text"
              value={design.caption ?? ""}
              maxLength={CAPTION_MAX}
              placeholder="Scan for menu"
              onChange={(e) =>
                onChange({
                  ...design,
                  caption: e.target.value ? e.target.value : undefined,
                })
              }
              className="mt-1 w-full rounded-md border border-line bg-transparent px-3 py-2 text-sm text-ink"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {CAPTION_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...design, caption: c })}
                  className="rounded-full border border-line px-2.5 py-1 text-xs text-ink-soft hover:border-ink-faint"
                >
                  {c}
                </button>
              ))}
            </div>
          </fieldset>

          {showUpgrade ? (
            <p role="status" className="text-sm text-ink-soft">
              Frames, a short caption, different corner styles and a center logo are part of
              Pro. You can try them here.{" "}
              <Link href="/account#upgrade" className="text-verdigris-deep underline underline-offset-2">
                Upgrade to save them on this code and download a print-ready PDF
              </Link>
              . Colors, shapes and SVG stay free.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
