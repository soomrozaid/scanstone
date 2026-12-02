# Forever code test

A one-time $15 USD purchase that adds one editable code slot to a Free account.
Up to 3 per account ($45). Pro already has 500 codes, so Pro accounts never see it.
Redirects are never gated by any of this.

## Switch

Off unless `STRIPE_FOREVER_CODE_PRICE_ID` is set to a Stripe `price_...` id.
With it unset nothing about the site changes: the limit error and the dashboard
banner behave as before and `/api/stripe/forever` just sends people back.

## Order to turn it on

1. Review and apply `supabase/migrations/20261201235500_forever_code_test.sql`.
   The code still works if it is deployed first (it falls back to 0 extra slots),
   but the offer cannot take payments until the migration is in.
2. In Stripe (live mode): create a product "Scanstone Forever code" with a
   one-time price of $15.00 USD (not recurring).
3. Stripe webhook endpoint (the existing one): make sure it also sends
   `charge.refunded` and `checkout.session.async_payment_succeeded`
   (`checkout.session.completed` is already sent).
4. Set `STRIPE_FOREVER_CODE_PRICE_ID` in Vercel Production, redeploy.

To stop selling, unset the variable and redeploy. Bought slots stay on the accounts.

## How it works

- Screen: `ForeverOfferGate` (new code and new short URL pages) and the edit
  section of the code page. Create shows at `used >= 10 + extra_code_slots`.
  Edit shows only when `used > 10 + extra_code_slots`. Editing at or under the cap is free.
- Checkout: `POST /api/stripe/forever` (Stripe Checkout `mode: "payment"`).
- Fulfilment: the webhook calls `grant_forever_code`, which locks the profile,
  records one row per Checkout session in `one_time_purchases` and adds a slot.
  A replay does nothing. If two payments land when the account is already at 3,
  the extra one is refunded automatically.
- Refunds: a full refund (`charge.refunded`) calls `refund_forever_code`, which
  removes the slot. The code itself stays live and its destination becomes
  read-only while the account is over its cap. Partial refunds are only logged.
- Metrics: `product_events` (`forever_limit_view`, `forever_checkout_click`,
  `forever_purchase`, `forever_refund`, `pro_checkout_from_limit_click`) and
  `one_time_purchases`. Service role only.

## Reading the results

```sql
select name, variant, count(*) as events, count(distinct user_id) as users
from product_events group by 1, 2 order by 1, 2;

select count(*) filter (where refunded_at is null and slots_granted > 0) as paid,
       count(*) filter (where refunded_at is not null) as refunded,
       sum(amount_cents) filter (where refunded_at is null) / 100.0 as revenue_usd
from one_time_purchases;
```
