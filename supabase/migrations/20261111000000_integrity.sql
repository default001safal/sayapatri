-- Integrity: the database now keeps the promises the apps make. (docs/BACKLOG.md, section B)
--
--   · One vendor, one day, one couple. A hold or a booking claims the day; nothing else can.
--   · Holds are real: they expire, and while they last nobody else can hold or book that day.
--   · Requests move only the way the product says, through functions that check who is asking.
--     Nobody can update a request directly any more.
--   · A message can be marked read by its recipient, and changed by nobody.
--   · A draft vendor's prices, packages, photos and calendar are private until they publish.
--   · updated_at everywhere, limits on uploads and on spam, an audit trail, and saait in a table.

-- ============================================================================================
-- Helpers
-- ============================================================================================

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- A vendor's details are visible when they are published, to their owner, and to admins.
create or replace function public.vendor_visible(v uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.vendors
     where id = v and (published or owner_id = auth.uid())
  ) or public.is_admin();
$$;

-- Text to uuid without throwing, for storage paths that may not start with one.
create or replace function public.try_uuid(t text) returns uuid
language sql immutable as $$
  select case when t ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then t::uuid end;
$$;

-- ============================================================================================
-- B8 · updated_at on everything that changes
-- ============================================================================================

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'weddings', 'vendors', 'vendor_packages', 'vendor_prices',
                           'vendor_availability', 'malas', 'requests', 'bookings'] loop
    execute format('alter table public.%I add column if not exists updated_at timestamptz not null default now()', t);
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ============================================================================================
-- B5 · a draft vendor stays private
-- ============================================================================================

drop policy if exists "prices read" on public.vendor_prices;
drop policy if exists "packages read" on public.vendor_packages;
drop policy if exists "availability read" on public.vendor_availability;
drop policy if exists "photos read" on public.vendor_photos;
create policy "prices read" on public.vendor_prices for select using (public.vendor_visible(vendor_id));
create policy "packages read" on public.vendor_packages for select using (public.vendor_visible(vendor_id));
create policy "availability read" on public.vendor_availability for select using (public.vendor_visible(vendor_id));
create policy "photos read" on public.vendor_photos for select using (public.vendor_visible(vendor_id));

-- Admins review drafts, so they need to see them.
drop policy if exists "published vendors" on public.vendors;
create policy "published vendors" on public.vendors for select using (published or owner_id = auth.uid() or public.is_admin());

-- ============================================================================================
-- B1, B2 · holds that mean something, and one claim per vendor per day
-- ============================================================================================

alter table public.requests drop column if exists hold_until_bs;
alter table public.requests add column if not exists hold_until timestamptz;

-- The whole of "nobody else can book it meanwhile": a day can carry one hold or one booking.
-- Two couples racing for the same day can't both win, however close together they tap.
create unique index if not exists requests_one_claim_per_day
  on public.requests (vendor_id, date_bs) where status in ('held', 'booked');

alter table public.bookings add column if not exists confirmed_by uuid references public.profiles (id);

-- Lapsed holds go back to being an open conversation. Run inline before every claim, and every
-- few minutes by cron (see the notifications migration), so a lapsed hold never blocks anyone.
create or replace function public.expire_holds(p_vendor uuid default null, p_date_bs text default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.requests
     set status = 'replied', hold_until = null
   where status = 'held' and hold_until is not null and hold_until < now()
     and (p_vendor is null or vendor_id = p_vendor)
     and (p_date_bs is null or date_bs = p_date_bs);
  get diagnostics n = row_count;
  return n;
end $$;

-- The vendor's calendar follows their requests: held is pending, booked is booked, and a hold
-- that ends (lapsed, cancelled, declined) frees the day again.
create or replace function public.requests_sync_calendar() returns trigger
language plpgsql security definer set search_path = public as $$
declare ad date;
begin
  if new.status is not distinct from old.status then return new; end if;
  select date_ad into ad from public.lagan_dates where wedding_id = new.wedding_id and date_bs = new.date_bs;

  if new.status in ('held', 'booked') then
    insert into public.vendor_availability (vendor_id, date_bs, date_ad, status)
    values (new.vendor_id, new.date_bs, coalesce(ad, current_date), case when new.status = 'held' then 'pending' else 'booked' end::public.availability)
    on conflict (vendor_id, date_bs) do update set status = excluded.status;
  elsif old.status = 'held' then
    delete from public.vendor_availability
     where vendor_id = new.vendor_id and date_bs = new.date_bs and status = 'pending';
  end if;
  return new;
end $$;
drop trigger if exists requests_sync_calendar on public.requests;
create trigger requests_sync_calendar after update of status on public.requests
  for each row execute function public.requests_sync_calendar();

-- The old trigger did the calendar too; requests_sync_calendar owns that now.
drop trigger if exists booking_confirmed on public.bookings;
drop function if exists public.on_booking();

-- ============================================================================================
-- B3 · requests move only through these functions
-- ============================================================================================

drop policy if exists "both update request" on public.requests;
revoke update on public.requests from anon, authenticated;

drop policy if exists "couple confirms booking" on public.bookings;
revoke insert, update, delete on public.bookings from anon, authenticated;

-- Whatever the app sends, a new request starts empty-handed, on one of the couple's own lagan
-- dates, to a vendor who is live.
create or replace function public.requests_before_insert() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.status := 'waiting';
    new.quote := null;
    new.quote_amount := null;
    new.hold_until := null;
    new.visit_at := null;
  end if;
  if not exists (select 1 from public.lagan_dates where wedding_id = new.wedding_id and date_bs = new.date_bs) then
    raise exception 'Ask about one of your own lagan dates' using errcode = '22023';
  end if;
  if not exists (select 1 from public.vendors where id = new.vendor_id and published) then
    raise exception 'That vendor isn''t taking requests yet' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists requests_before_insert on public.requests;
create trigger requests_before_insert before insert on public.requests
  for each row execute function public.requests_before_insert();

-- The request, locked for the rest of the transaction, or a clear refusal.
create or replace function public.claim_request(p_request uuid) returns public.requests
language plpgsql security definer set search_path = public as $$
declare r public.requests;
begin
  select * into r from public.requests where id = p_request for update;
  if r.id is null or not (public.is_wedding_member(r.wedding_id) or public.is_vendor_owner(r.vendor_id)) then
    raise exception 'This request is not yours' using errcode = '42501';
  end if;
  return r;
end $$;
revoke execute on function public.claim_request(uuid) from public, anon, authenticated;

-- Is the day free for this request? Clears lapsed holds first, then refuses if someone else has it.
create or replace function public.assert_day_free(r public.requests) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.expire_holds(r.vendor_id, r.date_bs);
  if exists (select 1 from public.requests o
              where o.vendor_id = r.vendor_id and o.date_bs = r.date_bs and o.id <> r.id and o.status = 'booked')
     or exists (select 1 from public.vendor_availability a
                 where a.vendor_id = r.vendor_id and a.date_bs = r.date_bs and a.status = 'booked'
                   and r.status <> 'booked') then
    raise exception 'That day is already booked' using errcode = '23505';
  end if;
  if exists (select 1 from public.requests o
              where o.vendor_id = r.vendor_id and o.date_bs = r.date_bs and o.id <> r.id and o.status = 'held') then
    raise exception 'That day is already held for another couple' using errcode = '23505';
  end if;
end $$;
revoke execute on function public.assert_day_free(public.requests) from public, anon, authenticated;

-- Vendor: hold the day for this couple, for a number of days (one to sixty).
create or replace function public.hold_date(p_request uuid, p_days int default 14) returns public.requests
language plpgsql security definer set search_path = public as $$
declare r public.requests;
begin
  r := public.claim_request(p_request);
  if not public.is_vendor_owner(r.vendor_id) then
    raise exception 'Only the vendor can hold a date' using errcode = '42501';
  end if;
  if r.status in ('booked', 'declined', 'cancelled') then
    raise exception 'This request is already %', r.status using errcode = '22023';
  end if;
  perform public.assert_day_free(r);
  begin
    update public.requests
       set status = 'held', hold_until = now() + make_interval(days => least(greatest(coalesce(p_days, 14), 1), 60))
     where id = r.id returning * into r;
  exception when unique_violation then
    raise exception 'That day is already held for another couple' using errcode = '23505';
  end;
  return r;
end $$;

-- Vendor: a quote, from their package and extras. Holding stays held; waiting becomes replied.
-- { "lines": [{ "label", "amount" }], "advance_pct": 20, "total": 575000, "package_id": "…" }
create or replace function public.send_quote(p_request uuid, p_quote jsonb) returns public.requests
language plpgsql security definer set search_path = public as $$
declare r public.requests; total int;
begin
  r := public.claim_request(p_request);
  if not public.is_vendor_owner(r.vendor_id) then
    raise exception 'Only the vendor can send a quote' using errcode = '42501';
  end if;
  if r.status in ('booked', 'declined', 'cancelled') then
    raise exception 'This request is already %', r.status using errcode = '22023';
  end if;
  total := (p_quote ->> 'total')::int;
  if total is null or total <= 0 then
    raise exception 'A quote needs a total' using errcode = '22023';
  end if;
  update public.requests
     set quote = p_quote, quote_amount = total,
         status = case when status = 'waiting' then 'replied'::public.request_status else status end
   where id = r.id returning * into r;
  return r;
end $$;

-- Either side: book it. The vendor can mark any open request booked. The couple can book once
-- the vendor has agreed: a hold, or a quote to accept. Nobody books a vendor who hasn't said yes.
create or replace function public.confirm_booking(p_request uuid, p_amount int default null) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare r public.requests; b public.bookings; amount int; advance int;
begin
  r := public.claim_request(p_request);
  if r.status = 'booked' then
    select * into b from public.bookings where request_id = r.id;
    return b;
  end if;
  if r.status in ('declined', 'cancelled') then
    raise exception 'This request is %', r.status using errcode = '22023';
  end if;
  if not public.is_vendor_owner(r.vendor_id) and r.status <> 'held' and r.quote is null then
    raise exception 'The vendor hasn''t agreed yet: ask them to hold the date or send a quote' using errcode = '22023';
  end if;
  perform public.assert_day_free(r);

  begin
    update public.requests set status = 'booked', hold_until = null where id = r.id returning * into r;
  exception when unique_violation then
    raise exception 'That day is already booked' using errcode = '23505';
  end;

  amount := coalesce(p_amount, r.quote_amount, 0);
  advance := (amount * coalesce((r.quote ->> 'advance_pct')::int, 0)) / 100;
  insert into public.bookings (request_id, amount, advance, confirmed_by)
  values (r.id, amount, advance, auth.uid()) returning * into b;
  return b;
end $$;

-- Vendor: not this one.
create or replace function public.decline_request(p_request uuid) returns public.requests
language plpgsql security definer set search_path = public as $$
declare r public.requests;
begin
  r := public.claim_request(p_request);
  if not public.is_vendor_owner(r.vendor_id) then
    raise exception 'Only the vendor can decline' using errcode = '42501';
  end if;
  if r.status = 'booked' then
    raise exception 'This request is already booked' using errcode = '22023';
  end if;
  update public.requests set status = 'declined', hold_until = null where id = r.id returning * into r;
  return r;
end $$;

-- Couple: never mind.
create or replace function public.cancel_request(p_request uuid) returns public.requests
language plpgsql security definer set search_path = public as $$
declare r public.requests;
begin
  r := public.claim_request(p_request);
  if not public.is_wedding_member(r.wedding_id) then
    raise exception 'Only the couple can cancel' using errcode = '42501';
  end if;
  if r.status = 'booked' then
    raise exception 'This is booked: talk to the vendor to cancel a booking' using errcode = '22023';
  end if;
  update public.requests set status = 'cancelled', hold_until = null where id = r.id returning * into r;
  return r;
end $$;

-- Either side: a venue visit. Null clears it.
create or replace function public.set_visit(p_request uuid, p_at timestamptz) returns public.requests
language plpgsql security definer set search_path = public as $$
declare r public.requests;
begin
  r := public.claim_request(p_request);
  if r.status in ('declined', 'cancelled') then
    raise exception 'This request is %', r.status using errcode = '22023';
  end if;
  update public.requests set visit_at = p_at where id = r.id returning * into r;
  return r;
end $$;

revoke execute on function public.hold_date(uuid, int), public.send_quote(uuid, jsonb), public.confirm_booking(uuid, int),
  public.decline_request(uuid), public.cancel_request(uuid), public.set_visit(uuid, timestamptz) from public, anon;
grant execute on function public.hold_date(uuid, int), public.send_quote(uuid, jsonb), public.confirm_booking(uuid, int),
  public.decline_request(uuid), public.cancel_request(uuid), public.set_visit(uuid, timestamptz) to authenticated;

-- The vendor's first message answers a waiting request.
create or replace function public.messages_mark_replied() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.requests r set status = 'replied'
   where r.id = new.request_id and r.status = 'waiting'
     and exists (select 1 from public.vendors v where v.id = r.vendor_id and v.owner_id = new.sender_id);
  return new;
end $$;
drop trigger if exists messages_mark_replied on public.messages;
create trigger messages_mark_replied after insert on public.messages
  for each row execute function public.messages_mark_replied();

-- ============================================================================================
-- B4 · messages: the recipient marks them read, nobody changes them
-- ============================================================================================

drop policy if exists "message mark read" on public.messages;
revoke update, delete on public.messages from anon, authenticated;
grant update (read_at) on public.messages to authenticated;
drop policy if exists "recipient marks read" on public.messages;
create policy "recipient marks read" on public.messages for update
  using (public.can_see_request(request_id) and sender_id <> auth.uid())
  with check (public.can_see_request(request_id) and sender_id <> auth.uid());

-- ============================================================================================
-- B10 · enough to stop a script, not a person
-- ============================================================================================

create or replace function public.limit_messages() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') and (
    select count(*) from public.messages where sender_id = new.sender_id and created_at > now() - interval '1 minute'
  ) >= 30 then
    raise exception 'Slow down a little: too many messages in a minute' using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists limit_messages on public.messages;
create trigger limit_messages before insert on public.messages for each row execute function public.limit_messages();

create or replace function public.limit_requests() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.requests where wedding_id = new.wedding_id and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'That''s a lot of requests in an hour. Try again a little later' using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists limit_requests on public.requests;
create trigger limit_requests before insert on public.requests for each row execute function public.limit_requests();

-- ============================================================================================
-- G4 · four packages, even when two saves race
-- ============================================================================================

create or replace function public.limit_vendor_packages() returns trigger
language plpgsql set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('vendor_packages:' || new.vendor_id::text));
  if (select count(*) from public.vendor_packages where vendor_id = new.vendor_id) >= 4 then
    raise exception 'A vendor can offer at most 4 packages';
  end if;
  return new;
end $$;

-- ============================================================================================
-- B9, G3 · storage: images only, sensible sizes, paths that don't throw
-- ============================================================================================

update storage.buckets set file_size_limit = 10 * 1024 * 1024,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
 where id = 'vendor-photos';
update storage.buckets set file_size_limit = 15 * 1024 * 1024,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
 where id = 'vendor-docs';

drop policy if exists "vendor photos upload" on storage.objects;
drop policy if exists "vendor photos delete" on storage.objects;
drop policy if exists "vendor docs upload" on storage.objects;
drop policy if exists "vendor docs read" on storage.objects;
create policy "vendor photos upload" on storage.objects for insert with check (
  bucket_id = 'vendor-photos' and public.is_vendor_owner(public.try_uuid((storage.foldername(name))[1])));
create policy "vendor photos delete" on storage.objects for delete using (
  bucket_id = 'vendor-photos' and public.is_vendor_owner(public.try_uuid((storage.foldername(name))[1])));
create policy "vendor docs upload" on storage.objects for insert with check (
  bucket_id = 'vendor-docs' and public.is_vendor_owner(public.try_uuid((storage.foldername(name))[1])));
drop policy if exists "vendor docs read" on storage.objects;
create policy "vendor docs read" on storage.objects for select using (
  bucket_id = 'vendor-docs' and (public.is_vendor_owner(public.try_uuid((storage.foldername(name))[1])) or public.is_admin()));

-- ============================================================================================
-- B11 · who did what, for the things that change someone's standing
-- ============================================================================================

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  target_table text not null,
  target_id text not null,
  detail jsonb not null default '{}',
  at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
drop policy if exists "admins read the log" on public.audit_log;
create policy "admins read the log" on public.audit_log for select using (public.is_admin());
revoke insert, update, delete on public.audit_log from anon, authenticated;

create or replace function public.audit_verification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.audit_log (actor, action, target_table, target_id, detail)
    values (auth.uid(), 'verification ' || new.status, 'vendor_verifications', new.vendor_id::text,
            jsonb_build_object('from', old.status, 'to', new.status, 'badge', new.badge_month, 'note', new.reviewer_note));
  end if;
  return new;
end $$;
drop trigger if exists audit_verification on public.vendor_verifications;
create trigger audit_verification after update on public.vendor_verifications
  for each row execute function public.audit_verification();

create or replace function public.audit_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role then
    insert into public.audit_log (actor, action, target_table, target_id, detail)
    values (auth.uid(), 'role ' || new.role, 'profiles', new.id::text, jsonb_build_object('from', old.role, 'to', new.role));
  end if;
  return new;
end $$;
drop trigger if exists audit_role on public.profiles;
create trigger audit_role after update of role on public.profiles
  for each row execute function public.audit_role();

-- Approval publishes the vendor; the reviewer is whoever approved.
create or replace function public.on_verification_approved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status in ('approved', 'rejected', 'needs_more') then
    new.reviewed_at := now();
    new.reviewed_by := coalesce(auth.uid(), new.reviewed_by);
  end if;
  if new.status = 'approved' and old.status is distinct from 'approved' then
    update public.vendors set verified_in = coalesce(new.badge_month, verified_in), published = true where id = new.vendor_id;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- ============================================================================================
-- B12 · saait in a table, so a new year's patro is a data change, not an app release
-- ============================================================================================

do $$ begin
  create type public.lagan_time as enum ('day', 'night', 'both');
exception when duplicate_object then null; end $$;

create table if not exists public.saait (
  date_bs text primary key check (date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  date_ad date not null,
  lagan public.lagan_time not null,
  source text not null default 'Hamro Patro, Ratopati'
);
alter table public.saait enable row level security;
drop policy if exists "saait is public" on public.saait;
create policy "saait is public" on public.saait for select using (true);
revoke insert, update, delete on public.saait from anon, authenticated;

-- 2083: 41 days, as published by Hamro Patro and Ratopati (03 Falgun 2082), which agree day for day.
insert into public.saait (date_bs, date_ad, lagan) values
  ('2083-01-07', '2026-04-20', 'day'),
  ('2083-01-08', '2026-04-21', 'both'),
  ('2083-01-22', '2026-05-05', 'night'),
  ('2083-01-23', '2026-05-06', 'day'),
  ('2083-01-24', '2026-05-07', 'night'),
  ('2083-01-25', '2026-05-08', 'day'),
  ('2083-01-30', '2026-05-13', 'night'),
  ('2083-01-31', '2026-05-14', 'day'),
  ('2083-03-09', '2026-06-23', 'day'),
  ('2083-03-13', '2026-06-27', 'day'),
  ('2083-03-14', '2026-06-28', 'night'),
  ('2083-03-15', '2026-06-29', 'night'),
  ('2083-03-17', '2026-07-01', 'day'),
  ('2083-03-18', '2026-07-02', 'day'),
  ('2083-03-23', '2026-07-07', 'day'),
  ('2083-08-09', '2026-11-25', 'both'),
  ('2083-08-10', '2026-11-26', 'both'),
  ('2083-08-16', '2026-12-02', 'night'),
  ('2083-08-17', '2026-12-03', 'day'),
  ('2083-08-19', '2026-12-05', 'night'),
  ('2083-08-24', '2026-12-10', 'night'),
  ('2083-08-25', '2026-12-11', 'night'),
  ('2083-08-26', '2026-12-12', 'day'),
  ('2083-10-04', '2027-01-18', 'night'),
  ('2083-10-12', '2027-01-26', 'night'),
  ('2083-10-15', '2027-01-29', 'both'),
  ('2083-10-19', '2027-02-02', 'both'),
  ('2083-10-20', '2027-02-03', 'both'),
  ('2083-10-27', '2027-02-10', 'both'),
  ('2083-11-03', '2027-02-15', 'both'),
  ('2083-11-04', '2027-02-16', 'day'),
  ('2083-11-11', '2027-02-23', 'day'),
  ('2083-11-12', '2027-02-24', 'day'),
  ('2083-11-15', '2027-02-27', 'night'),
  ('2083-11-16', '2027-02-28', 'day'),
  ('2083-11-17', '2027-03-01', 'night'),
  ('2083-11-18', '2027-03-02', 'day'),
  ('2083-11-20', '2027-03-04', 'both'),
  ('2083-11-25', '2027-03-09', 'night'),
  ('2083-11-26', '2027-03-10', 'day'),
  ('2083-11-30', '2027-03-14', 'night')
on conflict (date_bs) do update set date_ad = excluded.date_ad, lagan = excluded.lagan;
