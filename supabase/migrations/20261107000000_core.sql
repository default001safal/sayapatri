-- Sayapatri core schema: couples plan a wedding, vendors list themselves, requests and messages
-- join the two, and bookings close the loop. Dates are Bikram Sambat keys ('2083-11-14' = Falgun 14)
-- with the AD date alongside for sorting and reminders.

create extension if not exists "pgcrypto";

-- ---------- Types ----------
create type public.app_role as enum ('couple', 'vendor', 'admin');
create type public.category as enum ('venue', 'photo', 'makeup', 'mehendi', 'catering', 'decor', 'pandit', 'band');
create type public.availability as enum ('free', 'booked', 'pending');
create type public.request_status as enum ('waiting', 'replied', 'held', 'booked', 'declined', 'cancelled');
create type public.mala_status as enum ('draft', 'saved', 'sent');

-- ---------- People ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'couple',
  full_name text,
  phone text,
  lang text not null default 'en' check (lang in ('en', 'ne')),
  notify_replies boolean not null default true,
  notify_mala boolean not null default true,
  notify_saait boolean not null default false,
  created_at timestamptz not null default now()
);

-- A new auth user gets a profile; the role comes from sign-up metadata ({ role: 'vendor' } in the vendor app).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone, role)
  values (new.id, new.phone, coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'couple'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Couples ----------
create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  planner_role text not null default 'Bride',
  bride_name text,
  groom_name text,
  city text not null default 'Kathmandu',
  abroad boolean not null default false,
  lives_in text,
  guests int not null default 300 check (guests between 1 and 5000),
  budget text not null default 'unsure',
  needs public.category[] not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.weddings (owner_id);

-- Family members who plan alongside the owner.
create table public.wedding_members (
  wedding_id uuid references public.weddings (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  relation text,
  primary key (wedding_id, user_id)
);

create table public.lagan_dates (
  wedding_id uuid references public.weddings (id) on delete cascade,
  date_bs text not null check (date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  date_ad date not null,
  primary key (wedding_id, date_bs)
);

-- ---------- Vendors ----------
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null,
  slug text unique not null,
  name text not null,
  category public.category not null,
  area text not null,
  place text,
  kind text,
  capacity int,
  about text,
  film text,
  verified_in text,          -- e.g. 'Kartik 2083'; null until our team has visited
  published boolean not null default false,
  reply_minutes int,         -- typical reply time, shown as "replies in about 2 hours"
  created_at timestamptz not null default now()
);
create index on public.vendors (category, area) where published;

create table public.vendor_prices (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  label text not null,
  amount int not null check (amount >= 0),
  unit text check (unit in ('plate', 'day', 'person', 'event')),
  sort int not null default 0
);

create table public.vendor_photos (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  storage_path text not null,   -- in the 'vendor-photos' bucket
  caption text,
  sort int not null default 0
);

create table public.vendor_availability (
  vendor_id uuid references public.vendors (id) on delete cascade,
  date_bs text not null check (date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  date_ad date not null,
  status public.availability not null default 'free',
  primary key (vendor_id, date_bs)
);

-- ---------- Planning ----------
create table public.shortlist (
  wedding_id uuid references public.weddings (id) on delete cascade,
  vendor_id uuid references public.vendors (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wedding_id, vendor_id)
);

create table public.malas (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  title text not null,
  prompt text,
  date_bs text not null,
  vendor_ids uuid[] not null default '{}',
  request jsonb not null default '{}',
  status public.mala_status not null default 'draft',
  created_at timestamptz not null default now()
);
create index on public.malas (wedding_id, created_at desc);

-- One request per wedding, vendor and date. The chat hangs off it.
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  mala_id uuid references public.malas (id) on delete set null,
  source text,                 -- "Garden mala", "Shortlist", or the vendor's name
  date_bs text not null,
  guests int not null,
  status public.request_status not null default 'waiting',
  hold_until_bs text,
  visit_at timestamptz,
  quote_amount int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (wedding_id, vendor_id, date_bs)
);
create index on public.requests (vendor_id, status);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.messages (request_id, created_at);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid unique not null references public.requests (id) on delete cascade,
  amount int not null,
  advance int not null default 0,
  advance_paid_at timestamptz,
  confirmed_at timestamptz not null default now()
);

-- When a booking is confirmed: the request is booked and the vendor's date is taken.
create function public.on_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare r public.requests;
begin
  update public.requests set status = 'booked', updated_at = now() where id = new.request_id returning * into r;
  insert into public.vendor_availability (vendor_id, date_bs, date_ad, status)
  select r.vendor_id, r.date_bs, coalesce((select date_ad from public.lagan_dates where wedding_id = r.wedding_id and date_bs = r.date_bs), current_date), 'booked'
  on conflict (vendor_id, date_bs) do update set status = 'booked';
  return new;
end $$;
create trigger booking_confirmed after insert on public.bookings for each row execute function public.on_booking();

-- ---------- Access helpers ----------
create function public.is_wedding_member(w uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.weddings where id = w and owner_id = auth.uid())
      or exists (select 1 from public.wedding_members where wedding_id = w and user_id = auth.uid());
$$;

create function public.is_vendor_owner(v uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vendors where id = v and owner_id = auth.uid());
$$;

create function public.can_see_request(req uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.requests r
    where r.id = req and (public.is_wedding_member(r.wedding_id) or public.is_vendor_owner(r.vendor_id))
  );
$$;

-- ---------- Row level security ----------
alter table public.profiles enable row level security;
alter table public.weddings enable row level security;
alter table public.wedding_members enable row level security;
alter table public.lagan_dates enable row level security;
alter table public.vendors enable row level security;
alter table public.vendor_prices enable row level security;
alter table public.vendor_photos enable row level security;
alter table public.vendor_availability enable row level security;
alter table public.shortlist enable row level security;
alter table public.malas enable row level security;
alter table public.requests enable row level security;
alter table public.messages enable row level security;
alter table public.bookings enable row level security;

create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());

create policy "wedding members read" on public.weddings for select using (public.is_wedding_member(id));
create policy "owner writes wedding" on public.weddings for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "members" on public.wedding_members for select using (public.is_wedding_member(wedding_id));
create policy "owner manages members" on public.wedding_members for all
  using (exists (select 1 from public.weddings w where w.id = wedding_id and w.owner_id = auth.uid()));

create policy "lagan dates" on public.lagan_dates for all using (public.is_wedding_member(wedding_id)) with check (public.is_wedding_member(wedding_id));
create policy "shortlist" on public.shortlist for all using (public.is_wedding_member(wedding_id)) with check (public.is_wedding_member(wedding_id));
create policy "malas" on public.malas for all using (public.is_wedding_member(wedding_id)) with check (public.is_wedding_member(wedding_id));

-- Anyone signed in sees published vendors; owners see and edit their own, published or not.
create policy "published vendors" on public.vendors for select using (published or owner_id = auth.uid());
create policy "vendor owner edits" on public.vendors for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "vendor owner creates" on public.vendors for insert with check (owner_id = auth.uid());
create policy "prices read" on public.vendor_prices for select using (true);
create policy "prices write" on public.vendor_prices for all using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));
create policy "photos read" on public.vendor_photos for select using (true);
create policy "photos write" on public.vendor_photos for all using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));
create policy "availability read" on public.vendor_availability for select using (true);
create policy "availability write" on public.vendor_availability for all using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));

-- Requests: couples create them for their wedding; both sides read; vendors update status, hold and quote.
create policy "request read" on public.requests for select using (public.is_wedding_member(wedding_id) or public.is_vendor_owner(vendor_id));
create policy "couple sends request" on public.requests for insert with check (public.is_wedding_member(wedding_id));
create policy "both update request" on public.requests for update using (public.is_wedding_member(wedding_id) or public.is_vendor_owner(vendor_id));

create policy "message read" on public.messages for select using (public.can_see_request(request_id));
create policy "message send" on public.messages for insert with check (sender_id = auth.uid() and public.can_see_request(request_id));
create policy "message mark read" on public.messages for update using (public.can_see_request(request_id));

create policy "booking read" on public.bookings for select using (public.can_see_request(request_id));
create policy "couple confirms booking" on public.bookings for insert with check (
  exists (select 1 from public.requests r where r.id = request_id and r.status = 'held' and public.is_wedding_member(r.wedding_id))
);

-- ---------- Realtime: chats and request status update live in both apps ----------
alter publication supabase_realtime add table public.messages, public.requests;

-- ---------- Storage: vendor photos, public to read, owners upload into their vendor's folder ----------
insert into storage.buckets (id, name, public) values ('vendor-photos', 'vendor-photos', true) on conflict do nothing;
create policy "vendor photos read" on storage.objects for select using (bucket_id = 'vendor-photos');
create policy "vendor photos upload" on storage.objects for insert with check (
  bucket_id = 'vendor-photos' and public.is_vendor_owner(((storage.foldername(name))[1])::uuid)
);
create policy "vendor photos delete" on storage.objects for delete using (
  bucket_id = 'vendor-photos' and public.is_vendor_owner(((storage.foldername(name))[1])::uuid)
);
