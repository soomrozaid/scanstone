import type { Metadata } from "next";
import { LegalShell } from "@/components/cinema/LegalShell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Scanstone's terms, including the redirect covenant, in writing.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalShell title="Terms of Service" effective="Effective July 12, 2026" ghost="Terms" lead="The rules for using Scanstone, including the redirect covenant in writing.">
      <div className="space-y-10 text-[1.02rem] leading-[1.75] text-ink-soft">
        <section>
          <h2 className="display text-2xl text-ink">1. The service</h2>
          <p className="mt-2">
            Scanstone provides QR code generation (static and dynamic), redirect
            hosting for dynamic codes, and scan analytics. Free static codes are
            provided as-is, without an account.
          </p>
        </section>

        <section id="covenant" className="covenant relative scroll-mt-24 overflow-hidden rounded-[24px] border border-copper/40 bg-night p-6 text-paper/80 sm:p-8">
          <span aria-hidden="true" className="covenant-seal absolute -right-6 -top-6 flex h-28 w-28 items-center justify-center rounded-full border border-copper/50 font-mono text-[9px] uppercase tracking-[0.2em] text-copper-bright">
            <span className="covenant-ring absolute inset-2 rounded-full border border-dashed border-copper/40" />
            In writing
          </span>
          <h2 className="display pr-20 text-2xl text-paper sm:pr-16">
            2. The redirect covenant
          </h2>
          <p className="mt-2">
            We commit to keeping dynamic-code redirects operational regardless
            of your plan status: cancelling, downgrading, or exceeding plan
            limits will not disable existing redirects. Redirects end only if
            (a) you delete the code or your account, (b) the code violates
            section 4, or (c) Scanstone permanently shuts down, in which case
            we commit to at least 90 days&apos; email notice and a data-export
            window.
          </p>
          <span aria-hidden="true" className="covenant-sign mt-6 block h-px origin-left bg-gradient-to-r from-copper-bright via-copper to-transparent" />
        </section>

        <section>
          <h2 className="display text-2xl text-ink">
            3. Plans and billing
          </h2>
          <p className="mt-2">
            Pro is billed monthly or yearly via Stripe and renews automatically
            until cancelled. Cancel anytime from the billing portal; Pro
            features remain active until the end of the paid period. If you ask
            within 14 days of a charge, we refund that charge in full to the
            original payment method. The refund usually appears in 5 to 10
            business days. The same 14-day full refund applies to a one-time
            Forever code, which adds one editable code slot to a free account
            (up to 3 per account). If it is refunded, the slot is removed, any
            code you already made stays live, and its destination becomes
            read-only until you are back under your limit. Limits (number of
            dynamic codes, analytics history,
            export features) are enforced at creation and display time, never at
            scan time.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl text-ink">4. Acceptable use</h2>
          <p className="mt-2">
            You may not use Scanstone codes to link to or distribute:
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>malware, phishing pages, or credential-harvesting forms;</li>
            <li>content that is illegal in the United States;</li>
            <li>deceptive redirects that misrepresent their destination.</li>
          </ul>
          <p className="mt-2">
            We may disable codes that violate these rules. This is the sole
            service-side exception to the covenant, and will notify the account
            email when we do.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl text-ink">5. Your content</h2>
          <p className="mt-2">
            You retain all rights to your destination URLs and content. You
            grant us only the technical license needed to store them and serve
            the redirects you configured.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl text-ink">
            6. Warranty & liability
          </h2>
          <p className="mt-2">
            The service is provided &ldquo;as is.&rdquo; To the maximum extent
            permitted by law, our aggregate liability is limited to the amounts
            you paid us in the twelve months before a claim. We are not liable
            for the content of destination pages you or others configure.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl text-ink">7. Changes</h2>
          <p className="mt-2">
            We may update these terms; material changes will be announced to
            account emails at least 14 days in advance. Continued use after the
            effective date constitutes acceptance.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl text-ink">8. Contact</h2>
          <p className="mt-2">
            Questions:{" "}
            <a
              href="mailto:hello@scanstone.ca"
              className="text-verdigris-deep underline"
            >
              hello@scanstone.ca
            </a>
          </p>
        </section>
      </div>
    </LegalShell>
  );
}
