-- Packages: the tiers a vendor offers (e.g. Lawn, Classic, Royal), each with a price and what's included.
-- Couples pick one when they ask for a date; the vendor's quote starts from it. vendor_prices now holds extras.

create table public.vendor_packages (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  price int not null check (price > 0),
  unit text not null default 'event' check (unit in ('plate', 'event')),  -- 'plate' multiplies by guests
  includes text[] not null default '{}',
  popular boolean not null default false,                                 -- shown as "Most booked"
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.vendor_packages (vendor_id, sort);
-- Only one "Most booked" package per vendor.
create unique index vendor_packages_one_popular on public.vendor_packages (vendor_id) where popular;

alter table public.vendor_packages enable row level security;
create policy "packages read" on public.vendor_packages for select using (true);
create policy "packages write" on public.vendor_packages for all using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));

-- At most four packages per vendor, as the vendor app allows.
create function public.limit_vendor_packages() returns trigger
language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.vendor_packages where vendor_id = new.vendor_id) >= 4 then
    raise exception 'A vendor can offer at most 4 packages';
  end if;
  return new;
end $$;
create trigger vendor_packages_limit before insert on public.vendor_packages
  for each row execute function public.limit_vendor_packages();

-- The package a couple asked about (and the vendor quoted), plus the quote itself.
alter table public.requests add column package_id uuid references public.vendor_packages (id) on delete set null;
-- {"lines":[{"label","amount","note"}],"advance_pct":10,"hold_until_bs":"Mangsir 5","total":540000,"package_id":"…"}
alter table public.requests add column quote jsonb;

-- A request's package must belong to the vendor it was sent to.
create function public.request_package_matches() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.package_id is not null and not exists (
    select 1 from public.vendor_packages where id = new.package_id and vendor_id = new.vendor_id
  ) then
    raise exception 'That package belongs to another vendor';
  end if;
  return new;
end $$;
create trigger requests_package_matches before insert or update of package_id on public.requests
  for each row execute function public.request_package_matches();
