"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui";
import { downloadPdf, downloadPng, downloadSvg } from "@/components/qr/download";
import { hasBranding } from "@/lib/qr/branding";
import { withLogo } from "@/lib/qr/logo";
import type { QRDesign } from "@/lib/validate";

export function DownloadButtons({
  data,
  design,
  filename,
  svgAllowed,
  pdfAllowed,
  logoHref = null,
}: {
  data: string;
  design: QRDesign;
  filename: string;
  svgAllowed: boolean;
  /** Pro, or a Free account reprinting a framed code already saved on the plan. */
  pdfAllowed: boolean;
  /** The saved center logo as a PNG data URI, read on the server. */
  logoHref?: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const canPdf = pdfAllowed || hasBranding(design);
  const options = withLogo(design, logoHref);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-center gap-2">
        <Button
          type="button"
          variant="primary"
          onClick={async () => {
            setError(null);
            try {
              await downloadPng(data, options, filename);
            } catch {
              setError("Download failed. Try a different browser.");
            }
          }}
        >
          Download PNG
        </Button>
        {svgAllowed ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setError(null);
              try {
                downloadSvg(data, options, filename);
              } catch {
                setError("Download failed. Try a different browser.");
              }
            }}
          >
            SVG
          </Button>
        ) : null}
        {canPdf ? (
          <Button
            type="button"
            variant="ghost"
            onClick={async () => {
              setError(null);
              try {
                await downloadPdf(data, options, filename);
              } catch {
                setError("Download failed. Try a different browser.");
              }
            }}
          >
            PDF
          </Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-center text-xs text-danger">
          {error}
        </p>
      ) : null}
      <p className="text-center text-xs text-ink-faint">
        PNG is 2048px, sharp enough for a poster.
        {canPdf
          ? " PDF is a print-ready vector file."
          : " "}
      </p>
      {!canPdf ? (
        <p className="text-center text-xs text-ink-soft">
          <Link href="/account#upgrade" className="text-verdigris-deep underline underline-offset-2">
            Upgrade to Pro
          </Link>{" "}
          for a print-ready PDF, plus frames, a caption and your logo on the code.
        </p>
      ) : null}
    </div>
  );
}
