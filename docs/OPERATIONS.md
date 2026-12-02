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

## x402 paid route (`POST /api/x402/qr-code`)

Pay-per-call QR codes for AI agents: one editable code for a flat USDC price,
paid over [x402](https://www.x402.org) on Base. Built to be listed on
PayAPI Market (https://payapi.market/agent-marketplace/list) but it works with
any x402 client. **Off by default.** Until `X402_PAY_TO_ADDRESS` is set the
route answers `503 x402_not_configured` and nothing else changes. It needs no
database migration and does not touch Free/Pro plans or Stripe.

### How a call works (x402 v2, `exact` scheme, Circle USDC)

1. `POST /api/x402/qr-code` with no `PAYMENT-SIGNATURE` header returns `402`.
   The quote is in the `PAYMENT-REQUIRED` header (base64 JSON) and the same
   JSON in the body: network `eip155:8453`, asset
   `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`, `amount` in USDC base units,
   `payTo`, plus `extra: { name: "USD Coin", version: "2" }`. `GET` returns the
   same quote and never creates anything.
2. The client signs the payment and repeats the request with
   `PAYMENT-SIGNATURE` (base64 JSON payment payload).
3. Server: checks the body, asks the facilitator to **verify**, creates the
   code with the same helper the MCP connector uses (URL blocklist and
   private-network checks, Web Risk if `WEB_RISK_API_KEY` is set, the
   anonymous-creation abuse caps), and only then asks the facilitator to
   **settle**. Anything that fails before settlement is never charged.
4. Response `200` carries a `PAYMENT-RESPONSE` header (base64 JSON with the
   transaction hash) and a JSON body.
5. If settlement fails after the code was made, the code is disabled
   (`disabled_at`) so an unpaid code never serves a redirect.

Request body (JSON):

```json
{
  "url": "https://example.com/menu",
  "name": "Front window menu",
  "foreground": "#1c1917",
  "background": "#ffffff",
  "shape": "square",
  "include_svg_markup": true,
  "claim_token": "<optional, reuse to group codes>",
  "user_accepted_notice": true,
  "notice_version": "v1-agent"
}
```

Only `url` is required by the schema, but codes made without an account need
`user_accepted_notice: true` and `notice_version: "v1-agent"`, the same notice
the MCP connector uses (see `AGENT_NOTICE_TEXT`). The code is a guest code held
under a claim token. Response fields: `short_url`, `slug`, `destination`,
`qr_svg_url`, `qr_png_url`, `svg_markup` (unless turned off), `claim_url`,
`claim_token`, `redirect_expires: false`, `payment { transaction, network, payer }`.
Error bodies include `settled: false`.

### Turn it on

Set in Vercel (production), pipe values through stdin, then redeploy:

| Variable | Needed | Notes |
| --- | --- | --- |
| `X402_PAY_TO_ADDRESS` | yes | A Base USDC wallet you control (`0x` + 40 hex). Payments go straight here. |
| `CDP_API_KEY_ID`, `CDP_API_KEY_SECRET` | yes, for the default facilitator | Coinbase CDP Secret API key (Ed25519 base64 or ES256 PEM). Server-only. |
| `X402_PRICE_USD` | no | Default `1.00`. Up to 6 decimals, max 100. |
| `X402_NETWORK` | no | Default `eip155:8453` (Base). `eip155:84532` is Base Sepolia for test USDC. |
| `X402_FACILITATOR_URL` | no | Default `https://api.cdp.coinbase.com/platform/v2/x402`. Any https facilitator with `/verify` and `/settle` works; a keyless one needs no CDP keys. |

Check it: `curl -i -X POST https://www.scanstone.ca/api/x402/qr-code` should
return `402` with a `PAYMENT-REQUIRED` header. Make one real call yourself with
an x402 client (try Base Sepolia first) and confirm the USDC lands in the
wallet before listing anywhere.

### Listing on PayAPI Market

Listing is free (https://payapi.market/list or
https://payapi.market/agent-marketplace/list). Their checker needs: the live
`resource.url` (`https://www.scanstone.ca/api/x402/qr-code`), `payTo` equal to
the wallet on the listing, an example request (the JSON above), and Base
mainnet USDC. PayAPI pays one test call from its own balance only up to
$0.10. At the default $1.00 price the test needs a prefund (price plus 20%
for gas, sent to the wallet on their list page), so either set
`X402_PRICE_USD` to `0.10` or less for the verification, or send the prefund.
Each test call creates a real code pointing at the example destination.

### Watching it

Structured logs in Vercel: `x402_code_created` (slug, payer, transaction,
amount), `x402_verify_rejected`, `x402_settle_failed`, `x402_settle_unavailable`,
`x402_void_failed` (a paid code that could not be disabled: fix by hand),
`x402_not_configured`. Payments are also on-chain at the wallet. There is no
payments table, so keep the wallet's transaction export for tax records.
To turn it off, remove `X402_PAY_TO_ADDRESS` and redeploy. Existing codes keep
working.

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
