-- Sayapatri lists a business before it has signed up, and a family's interest is what brings it in.
--
-- A scouted listing is visible, and plainly not on Sayapatri yet: the name, what they do, where
-- they are, and nothing that would mean the business agreed to anything — no price, no calendar,
-- no "verified", none of their photos. A family can ask for them. That ask is what we carry to
-- the business, and it is worth far more than a cold "join our app": somebody wants you, on this
-- day, for this many people.
--
-- The rules that keep it honest live here rather than in the app:
--   · a request — a real conversation — cannot be sent to a listing nobody has claimed
--   · Mala never strings one into a plan
--   · how to reach a scouted business is ours alone, never readable through the API
--   · a business that wants no part of it is gone in one tap, with no account
--
-- Paste this whole file into the Supabase SQL editor. Safe to run twice.

-- ---------- where a listing came from ----------

do $$ begin
  create type public.listing_source as enum ('self', 'scouted', 'sample');
exception when duplicate_object then null; end $$;

alter table public.vendors
  add column if not exists listed_by public.listing_source not null default 'self',
  -- How to reach a business we scouted, so an ask can be carried to them. Ours alone.
  add column if not exists contact_phone text,
  add column if not exists contact_handle text,
  -- Whether anyone has signed up for it. owner_id stays private, so the app reads this instead.
  add column if not exists claimed boolean generated always as (owner_id is not null) stored,
  -- How many families have asked them to join, kept by a trigger on vendor_asks. A card can say
  -- "4 families asked for them" without every family being able to read the asks themselves.
  add column if not exists asks int not null default 0;

comment on column public.vendors.listed_by is 'self: the owner added it. scouted: we did, and nobody has claimed it. sample: ours, for the demo.';
comment on column public.vendors.contact_phone is 'Private. Never granted to anon or authenticated: it is how we reach a business, not something to publish.';

-- The seeded listings are ours; say so, so the app can retire them when real ones arrive.
-- Anything scouted already says 'scouted', and anything claimed has an owner, so this only ever
-- catches the demo set.
update public.vendors set listed_by = 'sample' where listed_by = 'self' and owner_id is null;

-- vendors has column-level grants. New columns need their own, and the two contact columns must
-- never get one — including if the catch-all grant in launch_prep is ever run again.
grant select (listed_by, claimed, asks) on public.vendors to anon, authenticated;
revoke select (contact_phone, contact_handle) on public.vendors from anon, authenticated;

-- ---------- a family asking for a business that isn't here yet ----------

create table if not exists public.vendor_asks (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  -- What the business needs to decide whether to come: which day, how many, what for.
  date_bs text check (date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  guests int check (guests > 0),
  note text,
  -- new: nobody has taken it to them yet. sent: we have. joined / dropped: how it ended.
  status text not null default 'new' check (status in ('new', 'sent', 'joined', 'dropped')),
  asked_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

-- One open ask per family per business: interest, not a way to pester somebody.
create unique index if not exists vendor_asks_one_open
  on public.vendor_asks (vendor_id, wedding_id) where status in ('new', 'sent');
create index if not exists vendor_asks_queue on public.vendor_asks (status, created_at);

alter table public.vendor_asks enable row level security;

drop policy if exists "family sees its asks" on public.vendor_asks;
create policy "family sees its asks" on public.vendor_asks for select
  using (public.is_wedding_member(wedding_id) or public.is_vendor_owner(vendor_id) or public.is_admin());

-- Asks are made through ask_vendor, which checks the listing is really unclaimed.
revoke insert, update, delete on public.vendor_asks from anon, authenticated;

-- The count on the listing, kept here rather than counted on every card.
create or replace function public.count_asks() returns trigger
language plpgsql security definer set search_path = public as $$
declare v uuid := coalesce(new.vendor_id, old.vendor_id);
begin
  update public.vendors
     set asks = (select count(*) from public.vendor_asks where vendor_id = v and status in ('new', 'sent', 'joined'))
   where id = v;
  return null;
end $$;

drop trigger if exists vendor_asks_count on public.vendor_asks;
create trigger vendor_asks_count after insert or update or delete on public.vendor_asks
  for each row execute function public.count_asks();

-- ---------- the family's side ----------

-- "Ask them to join". Returns how many families have now asked, which is the line the business
-- hears: a day, a size, and that they are not the only one.
create or replace function public.ask_vendor(
  p_vendor uuid, p_wedding uuid, p_date text default null, p_guests int default null, p_note text default null
) returns int
language plpgsql security definer set search_path = public as $$
declare v public.vendors; n int;
begin
  if not public.can_plan(p_wedding) then
    raise exception 'Only the family planning this can ask' using errcode = '42501';
  end if;
  select * into v from public.vendors where id = p_vendor;
  if not found or not v.published or v.archived_at is not null then
    raise exception 'That listing isn''t here' using errcode = '22023';
  end if;
  if v.owner_id is not null then
    raise exception 'They''re on Sayapatri already — send them a request instead' using errcode = '22023';
  end if;

  insert into public.vendor_asks (vendor_id, wedding_id, date_bs, guests, note, asked_by)
  values (p_vendor, p_wedding, nullif(trim(p_date), ''), p_guests, nullif(trim(p_note), ''), auth.uid())
  on conflict do nothing;

  select count(*) into n from public.vendor_asks where vendor_id = p_vendor and status in ('new', 'sent');
  return n;
end $$;

revoke execute on function public.ask_vendor(uuid, uuid, text, int, text) from public, anon;
grant execute on function public.ask_vendor(uuid, uuid, text, int, text) to authenticated;

-- ---------- what an unclaimed listing must never be ----------

-- A request is a conversation, and there is nobody on the other end of one of these. Without
-- this a family waits on a reply that cannot come.
create or replace function public.requests_need_an_owner() returns trigger
language plpgsql security definer set search_path = public as $$
declare owned boolean;
begin
  select owner_id is not null into owned from public.vendors where id = new.vendor_id;
  if not coalesce(owned, false) then
    raise exception 'That business hasn''t joined Sayapatri yet. Ask them to, and we''ll carry it over.'
      using errcode = '22023';
  end if;
  return new;
end $$;

drop trigger if exists requests_need_an_owner on public.requests;
create trigger requests_need_an_owner before insert on public.requests
  for each row execute function public.requests_need_an_owner();

-- ---------- what we take to the business ----------

-- The outreach queue: every ask nobody has carried over yet, with how to reach them and the code
-- that puts them straight into their own listing. Admins only — it holds phone numbers.
create or replace function public.open_asks()
returns table (
  ask_id uuid, asked_at timestamptz, vendor_id uuid, business text, category public.category, area text,
  contact_phone text, contact_handle text, code text, date_bs text, guests int, note text, asks_so_far bigint
)
language sql stable security definer set search_path = public as $$
  select a.id, a.created_at, v.id, v.name, v.category, v.area,
         v.contact_phone, v.contact_handle,
         (select i.code from public.vendor_invites i
           where i.vendor_id = v.id and i.claimed_at is null
           order by i.created_at desc limit 1),
         a.date_bs, a.guests, a.note,
         (select count(*) from public.vendor_asks o where o.vendor_id = v.id and o.status in ('new', 'sent'))
    from public.vendor_asks a
    join public.vendors v on v.id = a.vendor_id
   where a.status = 'new' and public.is_admin()
   order by a.created_at;
$$;

revoke execute on function public.open_asks() from public, anon;
grant execute on function public.open_asks() to authenticated;

-- Mark one as carried over, so the queue empties as the messages go out.
create or replace function public.ask_sent(p_ask uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update public.vendor_asks set status = 'sent', sent_at = now() where id = p_ask and status = 'new';
end $$;

revoke execute on function public.ask_sent(uuid) from public, anon;
grant execute on function public.ask_sent(uuid) to authenticated;

-- ---------- a business that wants no part of it ----------

-- One tap from the message we send, no account, no argument: the listing comes down and the code
-- stops working. Takes the code itself, which only the business we wrote to has.
create or replace function public.decline_listing(p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare inv public.vendor_invites; v public.vendors;
begin
  select * into inv from public.vendor_invites
   where code = upper(trim(p_code)) and claimed_at is null;
  if not found then return false; end if;
  select * into v from public.vendors where id = inv.vendor_id;
  if v.owner_id is not null then return false; end if;

  update public.vendors
     set published = false, archived_at = now(), archived_reason = 'Asked us not to list them'
   where id = inv.vendor_id;
  delete from public.vendor_invites where vendor_id = inv.vendor_id and claimed_at is null;
  update public.vendor_asks set status = 'dropped' where vendor_id = inv.vendor_id and status in ('new', 'sent');
  return true;
end $$;

revoke execute on function public.decline_listing(text) from public;
grant execute on function public.decline_listing(text) to anon, authenticated;

-- ---------- adding the listings ----------

-- A scouted listing is visible from the moment it's added — that is the whole point — and it
-- carries how to reach them. It has no price, no calendar and no verification, so nothing about
-- it says the business agreed to anything.
--
-- The contact argument is new, and `create or replace` with an extra argument makes a second
-- function rather than replacing the first — which is how two mala_candidates came to exist. So
-- the old shape goes first.
drop function if exists public.add_listing(text, public.category, text, text, text, text, text, uuid);
create or replace function public.add_listing(
  p_name text, p_category public.category, p_area text, p_place text default null, p_country text default 'NP',
  p_about text default null, p_note text default null, p_by uuid default null, p_contact text default null
) returns table (vendor_id uuid, code text)
language plpgsql security definer set search_path = public as $$
declare id uuid; country text := upper(coalesce(nullif(trim(p_country), ''), 'NP')); base text; c text := nullif(trim(p_contact), '');
begin
  if coalesce(trim(p_name), '') = '' then raise exception 'Say the business''s name' using errcode = '22023'; end if;
  if coalesce(trim(p_area), '') = '' then raise exception 'Say where they are' using errcode = '22023'; end if;
  base := trim(both '-' from regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g'));
  insert into public.vendors (slug, name, category, area, place, about, country, currency, published, languages,
                              listed_by, contact_phone, contact_handle)
  values (coalesce(nullif(base, ''), 'vendor') || '-' || lower(substr(replace(public.new_invite_code(), '-', ''), 1, 5)),
          trim(p_name), p_category, trim(p_area), nullif(trim(p_place), ''), nullif(trim(p_about), ''),
          country, public.currency_of(country), true, case when country = 'NP' then array['ne'] else array['ne', 'en'] end,
          'scouted',
          case when c ~ '^[+0-9][0-9 ()-]{5,}$' then c end,
          case when c ~ '^[+0-9][0-9 ()-]{5,}$' then null else c end)
  returning vendors.id into id;
  vendor_id := id;
  code := public.issue_invite(id, p_note, p_by);
  return next;
end $$;

revoke execute on function public.add_listing(text, public.category, text, text, text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.add_listing(text, public.category, text, text, text, text, text, uuid, text) to service_role;

-- The admin screen's own way in, which now carries how to reach them. Same trap as above: the
-- extra argument would make a second function, so the old shape goes first.
drop function if exists public.admin_add_listing(text, public.category, text, text, text, text);
create or replace function public.admin_add_listing(
  p_name text, p_category public.category, p_area text, p_place text default null, p_country text default 'NP',
  p_note text default null, p_contact text default null
) returns table (vendor_id uuid, code text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query select * from public.add_listing(p_name, p_category, p_area, p_place, p_country, null, p_note, auth.uid(), p_contact);
end $$;
revoke execute on function public.admin_add_listing(text, public.category, text, text, text, text, text) from public, anon;
grant execute on function public.admin_add_listing(text, public.category, text, text, text, text, text) to authenticated;

-- ---------- Mala plans with businesses that can answer ----------

-- There were two mala_candidates: a three-argument one and, since the abroad work, a
-- four-argument one that takes the celebration. The edge function calls the four, so the three
-- has been dead for weeks — and the ceremony filter added on 28 Kartik went onto the dead one,
-- which is why Mala would still put a mandap maker in a shraddha. The dead overload goes, so
-- there is only ever one to keep right, and the live one gains both conditions.
drop function if exists public.mala_candidates(uuid, text, int);

create or replace function public.mala_candidates(
  p_wedding uuid,
  p_date_bs text,
  p_per_category int default 6,
  p_celebration uuid default null
) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  w public.weddings;
  c public.celebrations;
  guests int;
  place_country text;
  place_city text;
  result jsonb;
begin
  select * into w from public.weddings where id = p_wedding;
  if w is null or not public.is_wedding_member(p_wedding) then
    raise exception 'Not your wedding' using errcode = '42501';
  end if;
  if p_celebration is not null then
    select * into c from public.celebrations where id = p_celebration and wedding_id = p_wedding;
    if c.id is null then raise exception 'That celebration isn''t part of your wedding' using errcode = '22023'; end if;
  end if;
  guests := coalesce(c.guests, w.guests);
  place_country := coalesce(c.country, 'NP');
  place_city := coalesce(c.city, w.city);

  with wanted as (
    select n::text as category from unnest(w.needs) n
    union
    select x from unnest(array['venue', 'photo', 'makeup', 'mehendi', 'catering', 'decor', 'pandit', 'band']) x
     where cardinality(w.needs) = 0
  ),
  open_vendors as (
    select v.*, public.vendor_from_amount(v.id, guests) as from_amount,
           public.to_npr(1, v.currency) as npr_rate
      from public.vendors v
      join wanted on wanted.category = v.category::text
     where v.published
       -- Somebody has to be there to answer.
       and v.owner_id is not null
       and (v.capacity is null or v.capacity >= guests)
       -- The ceremony decides who is even a candidate: no mandap at a shraddha, no DJ at a puja.
       and (cardinality(coalesce(v.events, '{}')) = 0 or w.kind = any (v.events))
       and public.vendor_serves(v, place_country, place_city)
       and public.vendor_free_on(v.id, p_date_bs)
  ),
  ranked as (
    select *,
           row_number() over (partition by category order by from_amount * npr_rate, name) as rn,
           -- Couples' ratings, pulled toward 4 while there are only a few reviews.
           row_number() over (partition by category
                              order by (coalesce(rating, 0) * coalesce(review_count, 0) + 8) / (coalesce(review_count, 0) + 2) desc,
                                       from_amount * npr_rate, name) as rn_rated
      from open_vendors
  )
  select coalesce(jsonb_agg(to_jsonb(x) order by x.category, x.from_amount), '[]'::jsonb) into result
  from (
    select r.id, r.name, r.category, r.area, r.kind, r.capacity, r.from_amount, r.currency, r.npr_rate,
           r.country, r.reach, r.rating, r.review_count,
           left(coalesce(r.about, ''), 160) as about,
           coalesce((select jsonb_agg(jsonb_build_object(
                       'id', p.id, 'name', p.name, 'price', p.price, 'unit', p.unit,
                       'popular', p.popular, 'includes', p.includes) order by p.sort)
                       from public.vendor_packages p where p.vendor_id = r.id), '[]'::jsonb) as packages,
           coalesce((select jsonb_agg(jsonb_build_object(
                       'label', pr.label, 'amount', pr.amount, 'unit', pr.unit) order by pr.sort)
                       from public.vendor_prices pr where pr.vendor_id = r.id), '[]'::jsonb) as prices
      from ranked r
     -- The cheapest few, and the best reviewed two even when they cost more.
     where r.rn <= greatest(p_per_category, 1)
        or (r.rn_rated <= 2 and coalesce(r.review_count, 0) > 0)
  ) x;

  return result;
end $$;

revoke all on function public.mala_candidates(uuid, text, int, uuid) from public, anon;
grant execute on function public.mala_candidates(uuid, text, int, uuid) to authenticated;

-- ---------- what was waiting while they were away ----------

-- The first thing a business sees after claiming: who asked for them, and for what. This is why
-- they stay.
create or replace function public.my_asks()
returns table (id uuid, date_bs text, guests int, note text, created_at timestamptz, kind public.event_kind, city text)
language sql stable security definer set search_path = public as $$
  select a.id, a.date_bs, a.guests, a.note, a.created_at, w.kind, w.city
    from public.vendor_asks a
    join public.vendors v on v.id = a.vendor_id
    join public.weddings w on w.id = a.wedding_id
   where v.owner_id = auth.uid() and a.status in ('new', 'sent')
   order by a.created_at desc;
$$;

revoke execute on function public.my_asks() from public, anon;
grant execute on function public.my_asks() to authenticated;
