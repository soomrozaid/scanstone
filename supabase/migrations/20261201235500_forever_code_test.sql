-- One-time "Forever code" test: $15 USD buys one extra editable code slot,
-- up to 3 per account. Plan stays 'free'. Nothing here changes redirects.
--
-- Review notes:
--   * Not applied to production. Apply only after Zaid approves.
--   * extra_code_slots, one_time_purchases and product_events are written only
--     with the service role (Stripe webhook and server routes).
--   * The 3-slot cap is passed in by the caller (p_max_slots) so the test can be
--     tuned without another migration. The column itself only forbids negatives.

-- ------------------------------------------------------ profiles.extra_code_slots
alter table public.profiles
  add column if not exists extra_code_slots integer not null default 0
  check (extra_code_slots >= 0);

comment on column public.profiles.extra_code_slots is
  'Extra editable-code slots bought with the one-time Forever code. Free plan cap = 10 + this. Ignored on Pro. Service role only.';

-- ------------------------------------------------------ one_time_purchases
create table public.one_time_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product text not null check (product in ('forever_code')),
  stripe_checkout_session_id text not null unique,
  stripe_payment_intent_id text unique,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'usd' check (char_length(currency) = 3),
  -- 0 means the purchase arrived over the cap and was refunded automatically.
  slots_granted integer not null check (slots_granted >= 0),
  refunded_at timestamptz,
  created_at timestamptz not null default now()
);

create index one_time_purchases_user_idx
  on public.one_time_purchases (user_id, created_at desc);

alter table public.one_time_purchases enable row level security;

-- Buyers can read their own receipts' rows. No insert, update or delete policies:
-- only the service role (webhook) writes.
create policy "one_time_purchases_select_own" on public.one_time_purchases
  for select using ((select auth.uid()) = user_id);

revoke insert, update, delete on table public.one_time_purchases
  from public, anon, authenticated;

-- ------------------------------------------------------ product_events
create table public.product_events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (name in (
    'forever_limit_view',
    'forever_checkout_click',
    'forever_purchase',
    'forever_refund',
    'pro_checkout_from_limit_click'
  )),
  variant text check (variant in ('create', 'edit', 'capped')),
  path text check (char_length(path) <= 200),
  created_at timestamptz not null default now()
);

create index product_events_name_created_idx
  on public.product_events (name, created_at desc);
create index product_events_user_idx
  on public.product_events (user_id, created_at desc);

alter table public.product_events enable row level security;
-- No policies: neither anon nor authenticated clients can read or write.
revoke all on table public.product_events from public, anon, authenticated;

-- ------------------------------------------------------ grant_forever_code
-- Called by the Stripe webhook after a paid Checkout session.
-- Returns 'granted', 'duplicate' (same session seen before) or 'over_cap'
-- (account already at p_max_slots: the purchase is recorded with 0 slots and
-- the caller refunds it; a repeat call for that session also returns 'over_cap').
create or replace function public.grant_forever_code(
  p_user_id uuid,
  p_session_id text,
  p_payment_intent_id text,
  p_amount_cents integer,
  p_currency text,
  p_max_slots integer
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current integer;
  v_existing integer;
begin
  -- Lock the profile first so concurrent purchases for one user run one at a time.
  select extra_code_slots into v_current
    from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'profile % not found', p_user_id;
  end if;

  select slots_granted into v_existing
    from public.one_time_purchases
    where stripe_checkout_session_id = p_session_id;
  if found then
    -- Seen before. If it was an over-cap purchase, say so again: the caller's
    -- refund is idempotent, so a retried webhook can finish a failed refund.
    return case when v_existing = 0 then 'over_cap' else 'duplicate' end;
  end if;

  if v_current >= p_max_slots then
    insert into public.one_time_purchases
      (user_id, product, stripe_checkout_session_id, stripe_payment_intent_id,
       amount_cents, currency, slots_granted)
    values
      (p_user_id, 'forever_code', p_session_id, p_payment_intent_id,
       p_amount_cents, lower(p_currency), 0);
    return 'over_cap';
  end if;

  insert into public.one_time_purchases
    (user_id, product, stripe_checkout_session_id, stripe_payment_intent_id,
     amount_cents, currency, slots_granted)
  values
    (p_user_id, 'forever_code', p_session_id, p_payment_intent_id,
     p_amount_cents, lower(p_currency), 1);

  update public.profiles
    set extra_code_slots = extra_code_slots + 1
    where id = p_user_id;
  return 'granted';
end;
$$;

revoke execute on function public.grant_forever_code(uuid, text, text, integer, text, integer)
  from public, anon, authenticated;
grant execute on function public.grant_forever_code(uuid, text, text, integer, text, integer)
  to service_role;

-- ------------------------------------------------------ refund_forever_code
-- Called by the Stripe webhook on a full refund. Takes the slot back; the code
-- itself is never deleted. Returns 'refunded', 'duplicate' or 'unknown'.
create or replace function public.refund_forever_code(
  p_payment_intent_id text
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_slots integer;
  v_refunded timestamptz;
begin
  select user_id into v_user
    from public.one_time_purchases
    where stripe_payment_intent_id = p_payment_intent_id;
  if not found then
    return 'unknown';
  end if;

  -- Same lock order as grant_forever_code: profile first, then the purchase.
  perform 1 from public.profiles where id = v_user for update;

  select slots_granted, refunded_at into v_slots, v_refunded
    from public.one_time_purchases
    where stripe_payment_intent_id = p_payment_intent_id for update;
  if v_refunded is not null then
    return 'duplicate';
  end if;

  update public.one_time_purchases
    set refunded_at = now()
    where stripe_payment_intent_id = p_payment_intent_id;

  if v_slots > 0 then
    update public.profiles
      set extra_code_slots = greatest(extra_code_slots - v_slots, 0)
      where id = v_user;
  end if;
  return 'refunded';
end;
$$;

revoke execute on function public.refund_forever_code(text)
  from public, anon, authenticated;
grant execute on function public.refund_forever_code(text) to service_role;
