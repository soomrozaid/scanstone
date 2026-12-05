# Operations Runbook

Production: **https://www.scanstone.ca** (Vercel project `fable-proj`).
`scanstone.vercel.app` remains assigned and redirects to the main domain.

## Deploy

```bash
npm run lint && npm run typecheck && npm test && npm run build   # gate
vercel deploy --prod --yes
PLAYWRIGHT_BASE_URL=https://scanstone.vercel.app npx playwright test --grep @smoke
```

Rollback: `vercel rollback` (or promote a previous deployment in the Vercel
dashboard). DB migrations are additive; never destructive without a backup.

## Environment

Canonical vars (see `.env.example`) live in Vercel (production) and
`.env.local` (dev, Stripe TEST mode). Change with
`vercel env add NAME production` (pipe the value via stdin; never paste
secrets into commands). After env changes, redeploy.

`GUEST_COOKIE_SECRET` is optional. Production can derive a signing key from
`SUPABASE_SECRET_KEY` after the guest-links migration, but a dedicated secret
(min 32 characters) is recommended so a Supabase key rotation does not drop
guest cookies.

## Supabase (project `mokpddtzkmaxlbjnejvf`)

- Migrations: add SQL file under `supabase/migrations/`, then
  `supabase db push --linked --yes`.
- Auth config: edit `supabase/config.toml`, then `supabase config push --yes`.
  Site URL + redirect allowlist live there.
- Backups: hosted Supabase keeps daily backups (free tier: 7 days). Before
  risky migrations: Dashboard → Database → Backups.
- Email: confirmations are OFF (autoconfirm) because built-in SMTP allows only
  ~2 emails/hour. Password-reset + magic-link emails share that allowance —
  configure custom SMTP (Dashboard → Auth → SMTP) and re-enable confirmations
  in config.toml when a sending domain exists.

## Stripe (account `acct_1TsaTn2LwqRiisrs`)

- LIVE product `prod_UsMjtazvXeoJ9d`; prices `price_1Tsbzh2LwqRiisrsGbGxrhDt`
  ($9/mo), `price_1Tsbzi2LwqRiisrsRbqHuKcp` ($79/yr).
- TEST product `prod_UsMi8zu1sDxhQ4`; prices `price_1Tsbz82LwqRiisrs2qeZssZd`,
  `price_1Tsbz82LwqRiisrsYQVYc7OD` (used by `.env.local`).
- LIVE webhook endpoint `we_1Tsci52LwqRiisrsyDmoWEBn` →
  `https://www.scanstone.ca/api/stripe/webhook`
  (events: checkout.session.completed, checkout.session.async_payment_succeeded,
  customer.subscription.created/updated/deleted, charge.refunded).
  Changed 2026-12-05 from `https://scanstone.vercel.app/api/stripe/webhook`,
  which now 301-redirects to www.scanstone.ca. Stripe does not follow
  redirects, so the webhook URL must always be the canonical production
  origin. The old URL is kept in the endpoint's `metadata.previous_url`.
- Card statement names: the account prefix is still "FBL PRJ" / descriptor
  "FABLE PROJ" (change in Dashboard → Settings → Public details). Pro
  subscriptions use product `statement_descriptor` "SCANSTONE PRO"; Forever code
  payments add `statement_descriptor_suffix` "SCANSTONE".
- Entitlements flow exclusively through the webhook → `profiles.plan`. If a
  customer says "I paid but I'm not Pro": Stripe Dashboard → webhook endpoint →
  check delivery attempts; replaying the event is safe (idempotency table
  `stripe_events`).
- Local billing testing: `stripe listen --forward-to
  localhost:3000/api/stripe/webhook` + card 4242 4242 4242 4242.

## Dedicated short domain (`scst.one`)

1. Add `scst.one` to the existing Vercel project (serve the app; do not configure
   a domain-wide redirect).
2. At the authoritative DNS provider, apply the exact A/CNAME and any ownership
   verification records Vercel requests. Replace conflicting parking A/AAAA
   records for this hostname; preserve unrelated records, including mail records.
3. Verify DNS and HTTPS, then set `SHORT_URL_ORIGIN=https://scst.one` in the
   Vercel production environment and redeploy. Keep `APP_URL` set to
   `https://www.scanstone.ca`; auth and billing remain on the main app.
4. Verify `https://scst.one/{slug}` and the existing
   `https://scanstone.vercel.app/r/{slug}` both redirect to the same destination.
   The short domain's homepage redirects to `APP_URL`.

Local testing: start the app with `SHORT_URL_ORIGIN=https://scst.one`, then
send requests to localhost with `Host: scst.one` to exercise the rewrite.
Leave this variable unset for ordinary local development.

## Changing the main app domain

1. `vercel domains add <domain>` (project `fable-proj`).
2. `vercel env` — update `APP_URL` (production) to the new origin; redeploy.
3. `supabase/config.toml` — update `site_url` + `additional_redirect_urls`;
   `supabase config push --yes`.
4. Stripe: `stripe webhook_endpoints update we_1Tsci52LwqRiisrsyDmoWEBn
   --url https://<domain>/api/stripe/webhook` (live key).
5. Re-run prod smoke tests. Note: previously printed dynamic codes embed the
   old origin — keep `scanstone.vercel.app` assigned to the project forever so
   they keep resolving (the covenant).

## Monitoring

- Runtime logs: `vercel logs scanstone.vercel.app` — structured JSON events:
  `scan_record_failed`, `webhook_processing_failed`, `checkout_create_failed`,
  `code_create_failed`, `account_delete_failed` are the ones that matter.
- Traffic: Vercel Analytics tab (cookieless, enabled via `@vercel/analytics`).
- DB health: Supabase Dashboard → Reports.

## Routine tasks

- Demo reseed: `set -a; source .env.local; set +a; node scripts/seed-demo.mjs`
- Disable an abusive short link or QR code (ToS §4) without deleting the row,
  so the slug can be re-enabled later. Run as the service role:

  `select disable_qr_code('the-slug', 'abuse');`

  Visitors then land on `/link-unavailable`. To restore:

  `select enable_qr_code('the-slug');`

  Deleting the row in `qr_codes` (Dashboard SQL) is still allowed when the
  slug should go away entirely.

## Product emails (plan-limit and first-scan)

Three one-time emails per user, sent through Resend from `src/lib/email/`:
`plan_limit_8` (heads-up at 8 of 10 free codes), `plan_limit_10` (at the free
limit) and `first_scan` (the owner's first scan across all their codes).

- Off by default. They send only when both `RESEND_API_KEY` and `EMAIL_FROM`
  are set (and `EMAIL_FROM` is on a domain verified in Resend).
- Dedupe lives in `public.lifecycle_emails`, primary key `(user_id, kind)`.
  Apply `20261201230000_lifecycle_emails.sql` before setting the keys. Without
  the table, claims fail, a line is logged, and nothing is sent.
- Plan-limit checks run after the response on code creation (dashboard, MCP)
  and guest-link claims. The first-scan check runs inside the existing
  `after()` in `/r/[slug]`, so redirect latency is unchanged.
- To stop an email for one user, insert their `(user_id, kind)` row by hand.

## Launch offer (Pro yearly, first year $59) and offer emails

- Stripe coupon `LAUNCH59`: $20 USD off, `duration: once`, Pro product only, `redeem_by` 2027-01-01T05:59:59Z (end of Dec 31, 2026 in Saskatchewan). Constants live in `src/lib/launch-offer.ts`; change both together to extend or end the offer.
- Applied only through `/account/upgrade?plan=yearly&offer=launch` (checkout route adds `discounts`; everyone else keeps the promotion-code box). If the coupon fails, checkout falls back to full price instead of blocking.
- The first-scan and plan-limit emails add the offer while it runs, with the sender address and a one-click "stop offers" link (`/api/email/unsubscribe`, HMAC-signed, stored as `user_metadata.promo_emails_optout` on the auth user, no schema change). Opted-out users, unreadable opt-out state, and users after the end date get the email without the offer. Alerts themselves are unchanged.
- The dashboard shows a matching banner to Free accounts while the offer runs.
