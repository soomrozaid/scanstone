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
  `https://scanstone.vercel.app/api/stripe/webhook`
  (events: checkout.session.completed, customer.subscription.created/updated/deleted).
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

## Custom domains (Pro)

Do not apply the migration or add env vars until the custom-domains PR is
approved and merged.

1. Apply `supabase/migrations/20261202000001_custom_domains.sql` with
   `supabase db push --linked --yes`.
2. Create a Vercel token with permission to add, verify, and remove domains on
   this project. Set `VERCEL_API_TOKEN`, `VERCEL_PROJECT_ID`
   (`prj_4zPRiH7xPQI8GuTgIRBA5351tjOa`), and `VERCEL_TEAM_ID`
   (`team_lTtmiqDpNFcr3CG3joB1qQD1`) in the Production environment. Redeploy.
3. A Pro user can then add a hostname on the Account page, create the DNS
   records we show, and click Check DNS.

The app never adds a customer domain to Vercel until those steps are done.
scst.one and www.scanstone.ca routing does not depend on this token.
