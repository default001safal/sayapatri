-- The gameplan, built: what makes Sayapatri useful on Magh 1 before families open, and the moats
-- Instagram can't copy.
--
--   · Vendor links        a family asks for a date from a vendor's own web page, no account needed
--                         (link_asks). The vendor's team hears at once and answers by phone.
--   · Waitlist            families say their city, ceremony and month; vendors see how many are
--                         planning near them (demand_near_me).
--   · True availability   outside bookings with a note, vendors.calendar_updated_at, a one-tap
--                         "still right" (confirm_calendar), and a weekly nudge for stale calendars.
--   · Category health     claimed vendors per category per launch city, for the admin board.
--   · Replacement         a family whose booked vendor drops out sees who else is free that day.
--   · Worked together     vendors name the vendors they work with (vendor_partners).
--   · Invitations         a page per ceremony with RSVPs, and vendor credits after the day.
--   · Reminders           shraddha, birthdays and anniversaries, a fortnight and a day ahead.
--   · Founding end        a month and a week before the free months end, the vendor hears.
--   · Reports             anyone can report a listing; admins see the reports.
--   · Plans               Mala finds vendors under their extra trades too; past a plan's photos
--                         and packages, the extras stop showing to families.
--
-- Paste after 20261207000100_business_plan.sql. Safe to run twice.

-- ============================================================================================
-- Asking from a vendor's link
-- ============================================================================================

create table if not exists public.link_asks (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 60),
  contact text not null check (char_length(contact) between 5 and 120),   -- a phone number or an email
  date_bs text check (date_bs is null or date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  guests int check (guests is null or guests between 1 and 5000),
  kind public.event_kind,
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'new' check (status in ('new', 'answered', 'closed'))
);
create index if not exists link_asks_vendor on public.link_asks (vendor_id, created_at desc);
alter table public.link_asks enable row level security;
drop policy if exists "the team reads its asks" on public.link_asks;
create policy "the team reads its asks" on public.link_asks for select using (public.is_vendor_owner(vendor_id) or public.is_admin());
drop policy if exists "the team marks its asks" on public.link_asks;
create policy "the team marks its asks" on public.link_asks for update using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));
revoke all on public.link_asks from anon, authenticated;
grant select on public.link_asks to authenticated;
grant update (status) on public.link_asks to authenticated;

-- Anyone with the link can ask, signed in or not. Three asks a day from one contact, fifty a day to
-- one vendor, so a link can't be used to flood a business.
create or replace function public.ask_from_link(
  p_slug text, p_name text, p_contact text, p_date_bs text default null, p_guests int default null,
  p_kind text default null, p_note text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v public.vendors; new_id uuid; who text := lower(trim(p_contact));
begin
  select * into v from public.vendors where slug = p_slug and published and archived_at is null;
  if v.id is null or v.owner_id is null then
    raise exception 'That page isn’t taking requests' using errcode = '22023';
  end if;
  if length(regexp_replace(who, '\D', '', 'g')) < 9 and who !~ '^\S+@\S+\.\S+$' then
    raise exception 'Add a phone number or an email so they can reach you' using errcode = '22023';
  end if;
  if (select count(*) from public.link_asks where link_asks.contact = who and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.link_asks where vendor_id = v.id and created_at > now() - interval '1 day') >= 50 then
    raise exception 'Slow down: try again tomorrow' using errcode = '22023';
  end if;
  insert into public.link_asks (vendor_id, name, contact, date_bs, guests, kind, note)
  values (v.id, trim(p_name), who, nullif(p_date_bs, ''), p_guests,
          case when p_kind in ('pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'other') then p_kind::public.event_kind end,
          nullif(trim(coalesce(p_note, '')), ''))
  returning link_asks.id into new_id;
  insert into public.notifications (user_id, kind, title, body, data, push)
  select t.uid, 'link_ask', trim(p_name) || ' asked from your link',
         coalesce('For ' || public.bs_label(nullif(p_date_bs, '')) || '. ', '') || 'Call or message them back: they’re waiting.',
         jsonb_build_object('link_ask', new_id), true
    from public.team_ids(v.id) as t(uid) join public.profiles p on p.id = t.uid;
  return new_id;
end $$;
revoke execute on function public.ask_from_link(text, text, text, text, int, text, text) from public;
grant execute on function public.ask_from_link(text, text, text, text, int, text, text) to anon, authenticated;

-- ============================================================================================
-- The waitlist says what families are planning
-- ============================================================================================

alter table public.launch_list
  add column if not exists ceremony public.event_kind,
  add column if not exists month text check (month is null or month ~ '^\d{4}-\d{2}$');   -- BS year and month
grant insert (ceremony, month) on public.launch_list to anon, authenticated;

-- How many families on the list are planning near this vendor, by ceremony and month: their city
-- or a branch's, and only the ceremonies the vendor works. Counts only, never who.
create or replace function public.demand_near_me()
returns table (ceremony text, month text, families int)
language sql stable security definer set search_path = public as $$
  with v as (select * from public.vendors where id = public.my_vendor_id())
  select l.ceremony::text, l.month, count(*)::int
    from public.launch_list l, v
   where l.app = 'couple' and l.city is not null
     and (public.same_area(v.area, l.city)
          or exists (select 1 from public.vendor_branches b where b.vendor_id = v.id and public.same_area(b.area, l.city)))
     and (l.ceremony is null or cardinality(coalesce(v.events, '{}')) = 0 or l.ceremony = any (v.events))
   group by 1, 2
   order by 2 nulls last, 1;
$$;
revoke execute on function public.demand_near_me() from public, anon;
grant execute on function public.demand_near_me() to authenticated;

-- ============================================================================================
-- True availability: outside bookings, freshness, the weekly check
-- ============================================================================================

alter table public.vendor_availability
  add column if not exists note text check (note is null or char_length(note) <= 120),  -- "Sharma family, by phone"
  add column if not exists source text not null default 'vendor' check (source in ('vendor', 'outside', 'sayapatri'));
alter table public.space_availability
  add column if not exists note text check (note is null or char_length(note) <= 120);
-- The note is the vendor's own; families see only the day's status.
revoke select on public.vendor_availability from anon, authenticated;
grant select (vendor_id, date_bs, date_ad, status, source) on public.vendor_availability to anon, authenticated;
revoke select on public.space_availability from anon, authenticated;
grant select (space_id, date_bs, date_ad, status) on public.space_availability to anon, authenticated;
grant update (note, source) on public.vendor_availability to authenticated;
grant update (note) on public.space_availability to authenticated;

-- The team reads its own notes.
create or replace function public.my_day_notes()
returns table (date_bs text, space_id uuid, note text)
language sql stable security definer set search_path = public as $$
  select a.date_bs, null::uuid, a.note from public.vendor_availability a where a.vendor_id = public.my_vendor_id() and a.note is not null
  union all
  select d.date_bs, d.space_id, d.note from public.space_availability d join public.vendor_spaces s on s.id = d.space_id
   where s.vendor_id = public.my_vendor_id() and d.note is not null;
$$;
revoke execute on function public.my_day_notes() from public, anon;
grant execute on function public.my_day_notes() to authenticated;

alter table public.vendors add column if not exists calendar_updated_at timestamptz;
grant select (calendar_updated_at) on public.vendors to anon, authenticated;

-- Any change to a calendar, by the vendor or by a booking, freshens it.
create or replace function public.touch_calendar() returns trigger
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if tg_table_name = 'space_availability' then
    select vendor_id into v from public.vendor_spaces where id = coalesce(new.space_id, old.space_id);
  else
    v := coalesce(new.vendor_id, old.vendor_id);
  end if;
  update public.vendors set calendar_updated_at = now() where id = v;
  return null;
end $$;
drop trigger if exists touch_calendar on public.vendor_availability;
create trigger touch_calendar after insert or update or delete on public.vendor_availability for each row execute function public.touch_calendar();
drop trigger if exists touch_calendar on public.space_availability;
create trigger touch_calendar after insert or update or delete on public.space_availability for each row execute function public.touch_calendar();

-- "Nothing's changed": one tap that says the calendar is right as it is.
create or replace function public.confirm_calendar() returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v uuid := public.my_vendor_id(); at timestamptz := now();
begin
  if v is null then raise exception 'List your business first' using errcode = '42501'; end if;
  update public.vendors set calendar_updated_at = at where id = v;
  return at;
end $$;
revoke execute on function public.confirm_calendar() from public, anon;
grant execute on function public.confirm_calendar() to authenticated;

-- Once a week: a calendar nobody has touched in seven days gets a nudge, to the whole team.
create or replace function public.check_calendars() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with stale as (
    select id from public.vendors
     where owner_id is not null and archived_at is null
       and (calendar_updated_at is null or calendar_updated_at < now() - interval '7 days')
  )
  insert into public.notifications (user_id, kind, title, body, data, push)
  select t.uid, 'calendar_check', 'Is your calendar still right?',
         'Families choose by who’s free on their date. Check your coming saait days: one tap if nothing changed.',
         jsonb_build_object('screen', 'calendar-check'), true
    from stale s
    cross join lateral public.team_ids(s.id) as t(uid)
    join public.profiles p on p.id = t.uid;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.check_calendars() from public, anon, authenticated;

-- ============================================================================================
-- Category health: are all 27 trades filling up in all ten cities?
-- ============================================================================================

create or replace function public.category_health()
returns table (city text, category text, claimed int, live int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  with cities(city) as (
    select unnest(array['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara', 'Chitwan', 'Butwal', 'Biratnagar', 'Birgunj', 'Dharan', 'Janakpur'])
  ), cats(category) as (
    select unnest(enum_range(null::public.category))::text
  )
  select c.city, k.category,
         count(v.id) filter (where v.owner_id is not null)::int,
         count(v.id) filter (where v.owner_id is not null and v.published)::int
    from cities c cross join cats k
    left join public.vendors v
      on v.archived_at is null
     and (v.area = c.city
          or exists (select 1 from public.vendor_branches b where b.vendor_id = v.id and b.area = c.city))
     and (v.category::text = k.category
          or exists (select 1 from public.vendor_categories x where x.vendor_id = v.id and x.category::text = k.category))
   group by c.city, k.category
   order by 2, 1;
end $$;
revoke execute on function public.category_health() from public, anon;
grant execute on function public.category_health() to authenticated;

-- ============================================================================================
-- The replacement promise
-- ============================================================================================

create table if not exists public.dropouts (
  request_id uuid primary key references public.requests (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  reported_by uuid references auth.users (id) on delete set null,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);
alter table public.dropouts enable row level security;
drop policy if exists "admins read dropouts" on public.dropouts;
create policy "admins read dropouts" on public.dropouts for select using (public.is_admin());
revoke all on public.dropouts from anon, authenticated;
grant select on public.dropouts to authenticated;

-- Verified vendors of the same kind, free on that day, who work where the ceremony is. Best rated
-- first. Nothing is promised but the search.
create or replace function public.replacements(p_request uuid)
returns table (id uuid, name text, category text, area text, rating numeric, review_count int, verified_in text)
language plpgsql stable security definer set search_path = public as $$
declare r public.requests; w public.weddings; gone public.vendors; place_country text; place_city text;
begin
  select * into r from public.requests where requests.id = p_request;
  if r.id is null or not public.is_wedding_member(r.wedding_id) then
    raise exception 'Not your plan' using errcode = '42501';
  end if;
  select * into w from public.weddings where weddings.id = r.wedding_id;
  select * into gone from public.vendors where vendors.id = r.vendor_id;
  select coalesce(c.country, 'NP'), coalesce(c.city, w.city) into place_country, place_city
    from (select 1) one left join public.celebrations c on c.id = r.celebration_id;
  return query
  select v.id, v.name, v.category::text, v.area, v.rating, v.review_count, v.verified_in
    from public.vendors v
   where v.id <> gone.id and v.published and v.owner_id is not null and v.archived_at is null
     and v.verified_in is not null
     and (v.category = gone.category
          or exists (select 1 from public.vendor_categories x where x.vendor_id = v.id and x.category = gone.category
                       and public.extra_shown(x.vendor_id, 'category', x.created_at, x.category::text)))
     and (v.capacity is null or v.capacity >= r.guests)
     and public.vendor_serves(v, place_country, place_city)
     and public.vendor_free_on(v.id, r.date_bs)
   order by (coalesce(v.rating, 0) * coalesce(v.review_count, 0) + 8) / (coalesce(v.review_count, 0) + 2) desc, v.name
   limit 8;
end $$;
revoke execute on function public.replacements(uuid) from public, anon;
grant execute on function public.replacements(uuid) to authenticated;

-- "Our vendor dropped out": the family says so, the booking is closed, the drop-out is on record
-- for review, and the replacements come back.
create or replace function public.vendor_dropped_out(p_request uuid, p_note text default null) returns int
language plpgsql security definer set search_path = public as $$
declare r public.requests; n int;
begin
  select * into r from public.requests where id = p_request for update;
  if r.id is null or not public.is_wedding_member(r.wedding_id) then
    raise exception 'Not your plan' using errcode = '42501';
  end if;
  if r.status <> 'booked' then
    raise exception 'Only a booked vendor can drop out' using errcode = '22023';
  end if;
  insert into public.dropouts (request_id, vendor_id, reported_by, note)
  values (r.id, r.vendor_id, auth.uid(), nullif(trim(coalesce(p_note, '')), ''))
  on conflict (request_id) do nothing;
  update public.requests set status = 'cancelled', hold_until = null where id = r.id;
  -- Their day isn't taken by this family any more.
  delete from public.vendor_availability where vendor_id = r.vendor_id and date_bs = r.date_bs and source <> 'outside';
  perform public.notify_side(r.id, 'vendor', auth.uid(), 'cancelled', 'A family says you dropped out',
    'They’ve marked their ' || public.bs_label(r.date_bs) || ' booking as cancelled by you. If that’s wrong, write to us from Help.');
  select count(*) into n from public.replacements(r.id);
  return n;
end $$;
revoke execute on function public.vendor_dropped_out(uuid, text) from public, anon;
grant execute on function public.vendor_dropped_out(uuid, text) to authenticated;

-- ============================================================================================
-- Worked together
-- ============================================================================================

create table if not exists public.vendor_partners (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  partner_id uuid not null references public.vendors (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (vendor_id, partner_id),
  check (vendor_id <> partner_id)
);
create index if not exists vendor_partners_partner on public.vendor_partners (partner_id);
alter table public.vendor_partners enable row level security;
drop policy if exists "partners read" on public.vendor_partners;
create policy "partners read" on public.vendor_partners for select
  using (public.vendor_visible(vendor_id) and public.vendor_visible(partner_id));
drop policy if exists "partners write" on public.vendor_partners;
create policy "partners write" on public.vendor_partners for all
  using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));
revoke all on public.vendor_partners from anon, authenticated;
grant select on public.vendor_partners to anon, authenticated;
grant insert, delete on public.vendor_partners to authenticated;

create or replace function public.partners_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.vendor_partners where vendor_id = new.vendor_id) >= 20 then
    raise exception 'Twenty is the most: remove one first' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists partners_cap on public.vendor_partners;
create trigger partners_cap before insert on public.vendor_partners for each row execute function public.partners_cap();

-- ============================================================================================
-- Invitation pages and RSVPs
-- ============================================================================================

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null unique references public.weddings (id) on delete cascade,
  slug text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  title text not null check (char_length(title) between 1 and 80),          -- "Aarav's pasni"
  hosts text check (hosts is null or char_length(hosts) <= 120),            -- "The Shrestha family"
  date_bs text check (date_bs is null or date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  date_ad date,
  time_text text check (time_text is null or char_length(time_text) <= 40),
  venue text check (venue is null or char_length(venue) <= 120),
  map_url text check (map_url is null or map_url ~ '^https://'),
  schedule jsonb not null default '[]',                                      -- [{ "time": "11:00", "what": "Bhoj" }]
  message text check (message is null or char_length(message) <= 600),
  credits boolean not null default false,   -- after the day, name the vendors who did the work
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.invitations enable row level security;
drop policy if exists "the family edits its invitation" on public.invitations;
create policy "the family edits its invitation" on public.invitations for all
  using (public.is_wedding_member(wedding_id)) with check (public.can_plan(wedding_id));
revoke all on public.invitations from anon, authenticated;
grant select, insert, delete on public.invitations to authenticated;
grant update (title, hosts, date_bs, date_ad, time_text, venue, map_url, schedule, message, credits, published) on public.invitations to authenticated;

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  contact text not null check (char_length(contact) between 3 and 120),
  guests int not null default 1 check (guests between 0 and 30),
  coming boolean not null default true,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (invitation_id, contact)
);
alter table public.rsvps enable row level security;
drop policy if exists "the family reads its rsvps" on public.rsvps;
create policy "the family reads its rsvps" on public.rsvps for select
  using (exists (select 1 from public.invitations i where i.id = invitation_id and public.is_wedding_member(i.wedding_id)));
revoke all on public.rsvps from anon, authenticated;
grant select on public.rsvps to authenticated;

-- The page as a guest sees it. Vendor credits only after the day, and only if the family said yes.
create or replace function public.invitation(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'title', i.title, 'hosts', i.hosts, 'date_bs', i.date_bs, 'date_ad', i.date_ad, 'time', i.time_text,
    'venue', i.venue, 'map_url', i.map_url, 'schedule', i.schedule, 'message', i.message, 'kind', w.kind,
    'credits', case when i.credits and i.date_ad is not null and i.date_ad < current_date then coalesce((
      select jsonb_agg(jsonb_build_object('name', v.name, 'category', v.category, 'slug', v.slug) order by v.category)
        from public.requests r join public.vendors v on v.id = r.vendor_id
       where r.wedding_id = i.wedding_id and r.status = 'booked' and v.published), '[]'::jsonb) end)
    from public.invitations i join public.weddings w on w.id = i.wedding_id
   where i.slug = p_slug and i.published;
$$;
revoke execute on function public.invitation(text) from public;
grant execute on function public.invitation(text) to anon, authenticated;

-- A guest answers. The same contact answering again changes their answer.
create or replace function public.rsvp(p_slug text, p_name text, p_contact text, p_guests int, p_coming boolean, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare i public.invitations;
begin
  select * into i from public.invitations where slug = p_slug and published;
  if i.id is null then raise exception 'That invitation isn’t open' using errcode = '22023'; end if;
  if (select count(*) from public.rsvps where invitation_id = i.id) >= 2000 then
    raise exception 'This invitation is full' using errcode = '22023';
  end if;
  insert into public.rsvps (invitation_id, name, contact, guests, coming, note)
  values (i.id, trim(p_name), lower(trim(p_contact)), coalesce(p_guests, 1), coalesce(p_coming, true), nullif(trim(coalesce(p_note, '')), ''))
  on conflict (invitation_id, contact) do update
    set name = excluded.name, guests = excluded.guests, coming = excluded.coming, note = excluded.note, updated_at = now();
end $$;
revoke execute on function public.rsvp(text, text, text, int, boolean, text) from public;
grant execute on function public.rsvp(text, text, text, int, boolean, text) to anon, authenticated;

-- ============================================================================================
-- Yearly reminders
-- ============================================================================================

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('shraddha', 'birthday', 'anniversary')),
  name text not null check (char_length(name) between 1 and 60),   -- whose
  bs_month int not null check (bs_month between 1 and 12),
  bs_day int not null check (bs_day between 1 and 32),
  -- The next few years' days in AD, worked out by the app from the Nepali date; the server can't.
  dates date[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.reminders enable row level security;
drop policy if exists "own reminders" on public.reminders;
create policy "own reminders" on public.reminders for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.reminders from anon, authenticated;
grant select, insert, update, delete on public.reminders to authenticated;

-- Daily: a fortnight ahead (time to book a pandit or a cake) and the day before.
create or replace function public.send_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.notifications (user_id, kind, title, body, data, push)
  select r.owner_id, 'reminder',
         case r.kind when 'shraddha' then r.name || '’s shraddha' when 'birthday' then r.name || '’s birthday' else r.name || '’s anniversary' end
           || case when current_date + 1 = any (r.dates) then ' is tomorrow' else ' is in two weeks' end,
         case r.kind when 'shraddha' then 'Check the tithi with your pandit, and book them early.'
                     else 'Time to plan it. Sayapatri has who you need.' end,
         jsonb_build_object('reminder', r.id), true
    from public.reminders r
   where current_date + 14 = any (r.dates) or current_date + 1 = any (r.dates);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.send_reminders() from public, anon, authenticated;

-- ============================================================================================
-- The founding months end: a month and a week ahead
-- ============================================================================================

create or replace function public.remind_founding_end() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.notifications (user_id, kind, title, body, data, push)
  select t.uid, 'plan_ending',
         case when v.plan_until = current_date + 30 then 'Your free months end in a month' else 'Your free months end in a week' end,
         'Then it’s Pro at the founding price for a year, or Free, which never goes away. See what Sayapatri brought you on Your plan.',
         jsonb_build_object('screen', 'plan'), true
    from public.vendors v
    cross join lateral public.team_ids(v.id) as t(uid)
    join public.profiles p on p.id = t.uid
   where v.founding_no is not null and v.plan_until in (current_date + 30, current_date + 7);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.remind_founding_end() from public, anon, authenticated;

-- ============================================================================================
-- Reporting a listing
-- ============================================================================================

create table if not exists public.vendor_reports (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  reporter uuid references auth.users (id) on delete set null,
  reason text not null check (reason in ('fake', 'scam', 'wrong', 'rude', 'other')),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
alter table public.vendor_reports enable row level security;
drop policy if exists "admins read reports" on public.vendor_reports;
create policy "admins read reports" on public.vendor_reports for select using (public.is_admin());
drop policy if exists "admins handle reports" on public.vendor_reports;
create policy "admins handle reports" on public.vendor_reports for update using (public.is_admin()) with check (public.is_admin());
revoke all on public.vendor_reports from anon, authenticated;
grant select on public.vendor_reports to authenticated;
grant update (handled_at) on public.vendor_reports to authenticated;

create or replace function public.report_vendor(p_vendor uuid, p_reason text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.vendors where id = p_vendor and published) then
    raise exception 'That listing isn’t live' using errcode = '22023';
  end if;
  if auth.uid() is not null and exists (select 1 from public.vendor_reports where vendor_id = p_vendor and reporter = auth.uid() and created_at > now() - interval '1 day') then
    return;   -- already reported today
  end if;
  if (select count(*) from public.vendor_reports where vendor_id = p_vendor and created_at > now() - interval '1 hour') >= 20 then
    return;
  end if;
  insert into public.vendor_reports (vendor_id, reporter, reason, note)
  values (p_vendor, auth.uid(), case when p_reason in ('fake', 'scam', 'wrong', 'rude') then p_reason else 'other' end, nullif(trim(coalesce(p_note, '')), ''));
end $$;
revoke execute on function public.report_vendor(uuid, text, text) from public;
grant execute on function public.report_vendor(uuid, text, text) to anon, authenticated;

-- ============================================================================================
-- Plans: photos and packages past the allowance stop showing to families
-- ============================================================================================

create or replace function public.under_plan(v uuid, what text, p_sort int, key text) returns boolean
language sql stable security definer set search_path = public as $$
  select case what
    when 'photos' then (select a.photos is null or (select count(*) from public.vendor_photos p where p.vendor_id = v and (p.sort, p.id::text) < (p_sort, key)) < a.photos
                          from public.vendor_allowance(v) a)
    when 'packages' then (select a.packages is null or (select count(*) from public.vendor_packages p where p.vendor_id = v and (p.sort, p.id::text) < (p_sort, key)) < a.packages
                          from public.vendor_allowance(v) a)
    else true end;
$$;
grant execute on function public.under_plan(uuid, text, int, text) to anon, authenticated;

drop policy if exists "photos read" on public.vendor_photos;
create policy "photos read" on public.vendor_photos for select using (
  public.vendor_visible(vendor_id) and (public.is_vendor_owner(vendor_id) or public.is_admin() or coalesce(public.under_plan(vendor_id, 'photos', sort, id::text), true)));
drop policy if exists "packages read" on public.vendor_packages;
create policy "packages read" on public.vendor_packages for select using (
  public.vendor_visible(vendor_id) and (public.is_vendor_owner(vendor_id) or public.is_admin() or coalesce(public.under_plan(vendor_id, 'packages', sort, id::text), true)));

-- ============================================================================================
-- The schedule
-- ============================================================================================

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sayapatri-check-calendars', '15 3 * * 0', 'select public.check_calendars()');   -- Sunday morning in Nepal
    perform cron.schedule('sayapatri-reminders', '30 2 * * *', 'select public.send_reminders()');
    perform cron.schedule('sayapatri-founding-end', '45 2 * * *', 'select public.remind_founding_end()');
  end if;
end $$;

-- ============================================================================================
-- Mala finds vendors under their extra trades too
-- ============================================================================================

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
    select v.*, wanted.category as wanted_cat, public.vendor_from_amount(v.id, guests) as from_amount,
           public.to_npr(1, v.currency) as npr_rate
      from public.vendors v
      -- Its main trade, or one it added that its plan still covers (a venue that caters).
      join wanted on wanted.category = v.category::text
                  or exists (select 1 from public.vendor_categories x
                              where x.vendor_id = v.id and x.category::text = wanted.category
                                and public.extra_shown(x.vendor_id, 'category', x.created_at, x.category::text))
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
           row_number() over (partition by wanted_cat order by from_amount * npr_rate, name) as rn,
           -- Couples' ratings, pulled toward 4 while there are only a few reviews.
           row_number() over (partition by wanted_cat
                              order by (coalesce(rating, 0) * coalesce(review_count, 0) + 8) / (coalesce(review_count, 0) + 2) desc,
                                       from_amount * npr_rate, name) as rn_rated
      from open_vendors
  )
  select coalesce(jsonb_agg(to_jsonb(x) order by x.category, x.from_amount), '[]'::jsonb) into result
  from (
    select r.id, r.name, r.wanted_cat as category, r.area, r.kind, r.capacity, r.from_amount, r.currency, r.npr_rate,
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

-- ============================================================================================
-- Saait days, for vendor link pages and the weekly check
-- ============================================================================================

-- The published lagan days (2083 from Hamro Patro and Ratopati, the same list the apps carry in
-- lib/saait.ts). Add 2084's when the patro publishes it.
create table if not exists public.saait_days (
  date_bs text primary key check (date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  date_ad date not null unique
);
insert into public.saait_days (date_bs, date_ad) values
  ('2083-01-07', '2026-04-20'),
  ('2083-01-08', '2026-04-21'),
  ('2083-01-22', '2026-05-05'),
  ('2083-01-23', '2026-05-06'),
  ('2083-01-24', '2026-05-07'),
  ('2083-01-25', '2026-05-08'),
  ('2083-01-30', '2026-05-13'),
  ('2083-01-31', '2026-05-14'),
  ('2083-03-09', '2026-06-23'),
  ('2083-03-13', '2026-06-27'),
  ('2083-03-14', '2026-06-28'),
  ('2083-03-15', '2026-06-29'),
  ('2083-03-17', '2026-07-01'),
  ('2083-03-18', '2026-07-02'),
  ('2083-03-23', '2026-07-07'),
  ('2083-08-09', '2026-11-25'),
  ('2083-08-10', '2026-11-26'),
  ('2083-08-16', '2026-12-02'),
  ('2083-08-17', '2026-12-03'),
  ('2083-08-19', '2026-12-05'),
  ('2083-08-24', '2026-12-10'),
  ('2083-08-25', '2026-12-11'),
  ('2083-08-26', '2026-12-12'),
  ('2083-10-04', '2027-01-18'),
  ('2083-10-12', '2027-01-26'),
  ('2083-10-15', '2027-01-29'),
  ('2083-10-19', '2027-02-02'),
  ('2083-10-20', '2027-02-03'),
  ('2083-10-27', '2027-02-10'),
  ('2083-11-03', '2027-02-15'),
  ('2083-11-04', '2027-02-16'),
  ('2083-11-11', '2027-02-23'),
  ('2083-11-12', '2027-02-24'),
  ('2083-11-15', '2027-02-27'),
  ('2083-11-16', '2027-02-28'),
  ('2083-11-17', '2027-03-01'),
  ('2083-11-18', '2027-03-02'),
  ('2083-11-20', '2027-03-04'),
  ('2083-11-25', '2027-03-09'),
  ('2083-11-26', '2027-03-10'),
  ('2083-11-30', '2027-03-14')
on conflict (date_bs) do nothing;
alter table public.saait_days enable row level security;
drop policy if exists "anyone reads saait days" on public.saait_days;
create policy "anyone reads saait days" on public.saait_days for select using (true);
revoke all on public.saait_days from anon, authenticated;
grant select on public.saait_days to anon, authenticated;

-- A vendor's link page: the next saait days and whether they're free, without the calendar itself.
create or replace function public.link_days(p_slug text, p_count int default 12)
returns table (date_bs text, date_ad date, free boolean)
language sql stable security definer set search_path = public as $$
  select s.date_bs, s.date_ad, public.vendor_free_on(v.id, s.date_bs)
    from public.vendors v, public.saait_days s
   where v.slug = p_slug and v.published and v.archived_at is null and s.date_ad >= current_date
   order by s.date_ad
   limit greatest(1, least(p_count, 40));
$$;
revoke execute on function public.link_days(text, int) from public;
grant execute on function public.link_days(text, int) to anon, authenticated;

-- Where the public pages live (vendor links, invitations). Change it when the domain is ready.
alter table public.launch add column if not exists site_url text not null default 'https://sayapatri.vercel.app';
grant update (site_url) on public.launch to authenticated;
