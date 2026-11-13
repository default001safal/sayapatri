-- Paying the advance: a couple pays a booking's advance with Khalti or eSewa, or the vendor marks
-- it received in cash or by bank. Every rupee is a row here; the `pay` function talks to the
-- wallets and is the only thing that can say a wallet payment went through.
--
-- Money moves through Sayapatri's merchant account. Paying it on to the vendor is done by hand
-- for now (`payouts` below is the ledger), so nothing here sends money anywhere by itself.

do $$ begin
  create type public.payment_provider as enum ('khalti', 'esewa', 'cash', 'bank');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.payment_status as enum ('initiated', 'pending', 'completed', 'failed', 'refunded');
exception when duplicate_object then null; end $$;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  request_id uuid not null references public.requests (id) on delete restrict,
  wedding_id uuid not null references public.weddings (id) on delete restrict,
  vendor_id uuid not null references public.vendors (id) on delete restrict,
  payer_id uuid references public.profiles (id) on delete set null,
  purpose text not null default 'advance' check (purpose in ('advance')),
  -- Whole rupees. The wallets take paisa; the function multiplies.
  amount int not null check (amount > 0),
  currency text not null default 'NPR' check (currency = 'NPR'),
  provider public.payment_provider not null,
  status public.payment_status not null default 'initiated',
  -- Test-mode payments (sandbox wallets) never count as money received.
  test boolean not null default false,
  -- Khalti's pidx, or the transaction_uuid sent to eSewa.
  provider_ref text,
  -- The wallet's own transaction id, once paid.
  provider_txn text,
  detail jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create unique index if not exists payments_provider_ref on public.payments (provider, provider_ref) where provider_ref is not null;
-- One advance per booking, however many times someone taps Pay.
create unique index if not exists payments_one_advance on public.payments (booking_id)
  where status = 'completed' and purpose = 'advance' and not test;
create index if not exists payments_booking on public.payments (booking_id, created_at desc);

alter table public.payments enable row level security;
drop policy if exists "payments: the couple, the vendor, admins" on public.payments;
create policy "payments: the couple, the vendor, admins" on public.payments for select
  using (public.is_wedding_member(wedding_id) or public.is_vendor_owner(vendor_id) or public.is_admin());
-- Nobody writes payments directly; the functions below do.
revoke insert, update, delete on public.payments from anon, authenticated;
grant select on public.payments to authenticated;

-- What Sayapatri owes each vendor, and what's been paid out. Admins only.
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete restrict,
  payment_id uuid references public.payments (id) on delete restrict,
  amount int not null,
  note text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.payouts enable row level security;
drop policy if exists "payouts: admins, and the vendor" on public.payouts;
create policy "payouts: admins, and the vendor" on public.payouts for select
  using (public.is_admin() or public.is_vendor_owner(vendor_id));
revoke insert, update, delete on public.payouts from anon, authenticated;
grant select on public.payouts to authenticated;

-- ============================================================================================
-- What the app shows about a booking's advance
-- ============================================================================================

drop function if exists public.booking_payment(uuid);
create or replace function public.booking_payment(p_request uuid)
returns table (booking_id uuid, amount int, advance int, currency text, paid_at timestamptz, paid_with text, payable boolean)
language sql stable security definer set search_path = public as $$
  select b.id, b.amount, b.advance, coalesce(v.currency, 'NPR'), b.advance_paid_at,
         (select p.provider::text from public.payments p
           where p.booking_id = b.id and p.status = 'completed' and not p.test
           order by p.completed_at desc limit 1),
         -- Wallets take rupees only, from Rs 10, and only until it's paid.
         b.advance_paid_at is null and b.advance >= 10 and coalesce(v.currency, 'NPR') = 'NPR'
    from public.bookings b
    join public.requests r on r.id = b.request_id
    join public.vendors v on v.id = r.vendor_id
   where b.request_id = p_request
     and (public.is_wedding_member(r.wedding_id) or public.is_vendor_owner(r.vendor_id) or public.is_admin());
$$;
revoke all on function public.booking_payment(uuid) from public, anon;
grant execute on function public.booking_payment(uuid) to authenticated;

-- ============================================================================================
-- Paying with a wallet: the couple starts, the `pay` function finishes
-- ============================================================================================

-- The couple taps "Pay with Khalti". Returns the payment to send to the wallet; the amount is
-- the booking's advance, never what the phone says.
drop function if exists public.start_payment(uuid, public.payment_provider, boolean);
create or replace function public.start_payment(p_request uuid, p_provider public.payment_provider, p_test boolean default false)
returns public.payments
language plpgsql security definer set search_path = public as $$
declare r public.requests; b public.bookings; v public.vendors; p public.payments; recent int;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if p_provider not in ('khalti', 'esewa') then raise exception 'Pay with Khalti or eSewa' using errcode = '22023'; end if;
  select * into r from public.requests where id = p_request;
  if r.id is null or not public.is_wedding_member(r.wedding_id) then
    raise exception 'Not your booking' using errcode = '42501';
  end if;
  select * into b from public.bookings where request_id = r.id;
  if b.id is null then raise exception 'Book the date first' using errcode = '22023'; end if;
  if b.advance_paid_at is not null then raise exception 'The advance is already paid' using errcode = '22023'; end if;
  if b.advance < 10 then raise exception 'There''s no advance to pay on this booking' using errcode = '22023'; end if;
  select * into v from public.vendors where id = r.vendor_id;
  if coalesce(v.currency, 'NPR') <> 'NPR' then
    raise exception 'Pay % directly: wallets only take rupees', v.name using errcode = '22023';
  end if;
  -- Enough tries to get past a wallet hiccup, not enough to flood a wallet with orders.
  select count(*) into recent from public.payments
   where booking_id = b.id and created_at > now() - interval '1 hour';
  if recent >= 10 then raise exception 'Too many tries. Wait a little and try again.' using errcode = '54000'; end if;

  insert into public.payments (booking_id, request_id, wedding_id, vendor_id, payer_id, amount, provider, test)
  values (b.id, r.id, r.wedding_id, r.vendor_id, auth.uid(), b.advance, p_provider, coalesce(p_test, false))
  returning * into p;
  return p;
end $$;
revoke all on function public.start_payment(uuid, public.payment_provider, boolean) from public, anon;
grant execute on function public.start_payment(uuid, public.payment_provider, boolean) to authenticated;

-- The function's word on a wallet payment, after asking the wallet itself. Service role only.
drop function if exists public.settle_payment(uuid, public.payment_status, text, text, jsonb);
create or replace function public.settle_payment(p_payment uuid, p_status public.payment_status, p_ref text default null, p_txn text default null, p_detail jsonb default null)
returns public.payments
language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments where id = p_payment for update;
  if p.id is null then raise exception 'No such payment' using errcode = '22023'; end if;
  -- Settled is settled: a late "failed" never undoes money received.
  if p.status = 'completed' and p_status <> 'refunded' then return p; end if;

  update public.payments set
    status = p_status,
    provider_ref = coalesce(p_ref, provider_ref),
    provider_txn = coalesce(p_txn, provider_txn),
    detail = coalesce(p_detail, detail),
    updated_at = now(),
    completed_at = case when p_status = 'completed' then now() else completed_at end
   where id = p.id
  returning * into p;

  if p.status = 'completed' and not p.test then
    update public.bookings set advance_paid_at = coalesce(advance_paid_at, now()) where id = p.booking_id;
    insert into public.payouts (vendor_id, payment_id, amount, note)
    values (p.vendor_id, p.id, p.amount, 'Advance paid by ' || p.provider::text);
  end if;
  return p;
end $$;
revoke all on function public.settle_payment(uuid, public.payment_status, text, text, jsonb) from public, anon, authenticated;

-- What the `pay` function needs to build a wallet order: the payment and who it's for.
drop function if exists public.payment_for_wallet(uuid);
create or replace function public.payment_for_wallet(p_payment uuid)
returns table (id uuid, amount int, provider public.payment_provider, status public.payment_status, test boolean, provider_ref text, request_id uuid, vendor_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.amount, p.provider, p.status, p.test, p.provider_ref, p.request_id, v.name
    from public.payments p join public.vendors v on v.id = p.vendor_id
   where p.id = p_payment;
$$;
revoke all on function public.payment_for_wallet(uuid) from public, anon, authenticated;

-- ============================================================================================
-- Paid some other way: the vendor says so
-- ============================================================================================

drop function if exists public.mark_advance_paid(uuid, public.payment_provider);
create or replace function public.mark_advance_paid(p_request uuid, p_method public.payment_provider default 'cash')
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare r public.requests; b public.bookings;
begin
  if p_method not in ('cash', 'bank') then raise exception 'Cash or bank' using errcode = '22023'; end if;
  select * into r from public.requests where id = p_request;
  if r.id is null or not public.is_vendor_owner(r.vendor_id) then
    raise exception 'Only the vendor can mark an advance received' using errcode = '42501';
  end if;
  select * into b from public.bookings where request_id = r.id for update;
  if b.id is null then raise exception 'Nothing is booked yet' using errcode = '22023'; end if;
  if b.advance_paid_at is not null then return b; end if;
  if b.advance > 0 then
    insert into public.payments (booking_id, request_id, wedding_id, vendor_id, payer_id, amount, provider, status, completed_at)
    values (b.id, r.id, r.wedding_id, r.vendor_id, null, b.advance, p_method, 'completed', now());
  end if;
  update public.bookings set advance_paid_at = now() where id = b.id returning * into b;
  return b;
end $$;
revoke all on function public.mark_advance_paid(uuid, public.payment_provider) from public, anon;
grant execute on function public.mark_advance_paid(uuid, public.payment_provider) to authenticated;
