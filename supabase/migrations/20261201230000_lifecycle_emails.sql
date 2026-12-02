-- Product emails: dedupe ledger for the plan-limit heads-up (8 of 10), the
-- at-limit email (10 of 10) and the first-scan alert.
--
-- One row per (user, kind) means each user gets each email at most once, ever.
-- The app inserts the row first (that is the claim) and sends only if the
-- insert succeeded; a unique violation means it was already sent. If a send
-- fails the app deletes its row so a later event can retry.
--
-- Service-role only: RLS is on with no policies, like stripe_events.

create table public.lifecycle_emails (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('plan_limit_8', 'plan_limit_10', 'first_scan')),
  -- The code that triggered a first_scan email. Kept if the code is deleted.
  code_id uuid references public.qr_codes (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind)
);

alter table public.lifecycle_emails enable row level security;
