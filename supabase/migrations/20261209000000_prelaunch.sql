-- The pre-launch, from Poush 17 (1 Jan 2027): a waitlist for families and a blueprint for vendors.
--
--   · blueprints          a vendor's pre-enrolment: who they are, what they do, where, for which
--                         ceremonies, from what price, how they get work today, which plan they'd
--                         consider. Not a listing: nothing public. Sent from the website, no account.
--   · founding places     a blueprint reserves the next founding place, in order. It's confirmed when
--                         the vendor lists (from Magh 1) and lapses if they haven't by Falgun 1.
--                         Reserved places count against the 1,000.
--   · Magh 1              until vendors_open, only admins can create a listing; vendors pre-enrol.
--   · my_blueprint()      once they sign up with the same number or email, the vendor app starts
--                         their listing from it.
--   · prelaunch_stats()   for the admin: sign-ups by day, trade, city, plan interest, and families
--                         by city, ceremony and month.
--
-- Paste after 20261208000000_gameplan.sql. Safe to run twice.

-- A phone number or an email, said one way: the last ten digits of a number, an email in lower case.
create or replace function public.norm_contact(p text) returns text
language sql immutable as $$
  select case when p is null then null
              when position('@' in p) > 0 then lower(trim(p))
              else right(regexp_replace(p, '\D', '', 'g'), 10) end;
$$;
revoke execute on function public.norm_contact(text) from public, anon, authenticated;

create table if not exists public.blueprints (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  contact text not null unique check (char_length(contact) between 5 and 120),   -- norm_contact()
  phone text check (phone is null or char_length(phone) <= 30),
  email text check (email is null or char_length(email) <= 120),
  name text not null check (char_length(name) between 1 and 80),                 -- the business
  person text check (person is null or char_length(person) <= 60),               -- who filled it in
  category public.category not null,
  more_categories public.category[] not null default '{}',
  city text not null check (char_length(city) between 1 and 60),
  more_cities text[] not null default '{}',
  ceremonies public.event_kind[] not null default '{}',
  from_price int check (from_price is null or from_price between 0 and 100000000),
  price_unit text check (price_unit is null or price_unit in ('event', 'plate', 'day', 'piece', 'hour')),
  capacity int check (capacity is null or capacity between 1 and 20000),
  team_size text check (team_size is null or team_size in ('1', '2-5', '6-15', '16+')),
  years text check (years is null or years in ('<1', '1-3', '4-10', '10+')),
  work_from text[] not null default '{}',     -- where bookings come from today: instagram, facebook, tiktok, word, website, walkin, planners
  instagram text check (instagram is null or char_length(instagram) <= 120),
  facebook text check (facebook is null or char_length(facebook) <= 200),
  plan_interest text check (plan_interest is null or plan_interest in ('free', 'pro', 'premium', 'business', 'unsure')),
  note text check (note is null or char_length(note) <= 600),
  source text check (source is null or char_length(source) <= 60),    -- utm_source or the page they came from
  reserved_no int,                            -- the founding place it holds, in order of sign-up
  -- The listing it became. Checked at commit: it's set while the listing is still being made.
  vendor_id uuid references public.vendors (id) on delete set null deferrable initially deferred
);
create index if not exists blueprints_created on public.blueprints (created_at);
alter table public.blueprints enable row level security;
drop policy if exists "admins read blueprints" on public.blueprints;
create policy "admins read blueprints" on public.blueprints for select using (public.is_admin());
revoke all on public.blueprints from anon, authenticated;
grant select on public.blueprints to authenticated;

-- Places held by blueprints that haven't become listings yet. They lapse on Falgun 1.
create or replace function public.places_held() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.blueprints b, public.launch l
   where l.id = 1 and b.reserved_no is not null and b.vendor_id is null and current_date < l.couples_open;
$$;
revoke execute on function public.places_held() from public, anon, authenticated;

create or replace function public.founding_left() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, l.founding_cap - (select count(*) from public.vendors where founding_no is not null) - public.places_held())::int
    from public.launch l where l.id = 1;
$$;

-- The next founding place. A vendor with a held place always gets one; anyone else only while
-- places are left after the held ones.
create or replace function public.take_founding_place(p_held boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare cap int; taken int;
begin
  perform pg_advisory_xact_lock(hashtext('sayapatri-founding'));
  select founding_cap into cap from public.launch where id = 1;
  select count(*) into taken from public.vendors where founding_no is not null;
  if p_held then return taken + 1; end if;
  return case when cap is not null and taken + public.places_held() < cap then taken + 1 end;
end $$;
revoke execute on function public.take_founding_place(boolean) from public, anon, authenticated;
drop function if exists public.take_founding_place();

-- The blueprint behind a new listing's owner, by their sign-in number or email; marks it used.
create or replace function public.use_blueprint(p_owner uuid, p_vendor uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare b public.blueprints;
begin
  select bp.* into b from public.blueprints bp join auth.users u on u.id = p_owner
   where bp.vendor_id is null
     and bp.contact in (public.norm_contact(u.phone), public.norm_contact(u.email))
   order by bp.created_at limit 1
   for update of bp;
  if b.id is null then return false; end if;
  update public.blueprints set vendor_id = p_vendor, updated_at = now() where id = b.id;
  return b.reserved_no is not null and current_date < (select couples_open from public.launch where id = 1);
end $$;
revoke execute on function public.use_blueprint(uuid, uuid) from public, anon, authenticated;

-- As before (launch plan, then Business), and: before Magh 1 only admins list; a held place is kept.
create or replace function public.assign_founding() returns trigger
language plpgsql set search_path = public as $$
declare place int; until date; held boolean;
begin
  if tg_op = 'INSERT' then
    if current_user in ('anon', 'authenticated') then
      if not public.is_admin() and current_date < (select vendors_open from public.launch where id = 1) then
        raise exception 'Listing opens on Magh 1. Until then, pre-enrol on the website to hold a founding place' using errcode = '42501';
      end if;
      new.plan := 'free'; new.plan_until := null; new.founding_no := null;
      new.extra_spaces := 0; new.extra_branches := 0; new.extra_categories := 0;
    end if;
  elsif (new.plan is distinct from old.plan or new.plan_until is distinct from old.plan_until or new.founding_no is distinct from old.founding_no
         or new.extra_spaces is distinct from old.extra_spaces or new.extra_branches is distinct from old.extra_branches
         or new.extra_categories is distinct from old.extra_categories)
        and current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.plan := old.plan; new.plan_until := old.plan_until; new.founding_no := old.founding_no;
    new.extra_spaces := old.extra_spaces; new.extra_branches := old.extra_branches; new.extra_categories := old.extra_categories;
  end if;
  if new.owner_id is null or new.founding_no is not null or (tg_op = 'UPDATE' and old.owner_id is not null) then
    return new;
  end if;
  held := public.use_blueprint(new.owner_id, new.id);
  place := public.take_founding_place(held);
  if place is not null then
    select founding_until into until from public.launch where id = 1;
    new.founding_no := place;
    new.plan := case when new.category = 'venue' then 'business' else 'premium' end;
    new.plan_until := until;
  end if;
  return new;
end $$;

-- Sent from the website's form, no account needed. The same number or email again updates it and
-- keeps its place. Returns the place it holds (null once they're gone) and how many are left.
create or replace function public.submit_blueprint(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_phone text := nullif(trim(p->>'phone'), '');
  v_email text := nullif(lower(trim(p->>'email')), '');
  key text := coalesce(public.norm_contact(v_phone), public.norm_contact(v_email));
  b public.blueprints; place int; l public.launch; is_new boolean := false;
begin
  select * into l from public.launch where id = 1;
  if current_date >= l.couples_open then
    raise exception 'Pre-enrolment has closed: list your business in the app' using errcode = '22023';
  end if;
  if key is null or (position('@' in key) = 0 and length(key) < 9) or (position('@' in key) > 0 and key !~ '^\S+@\S+\.\S+$') then
    raise exception 'Add a phone number or an email so we can reach you' using errcode = '22023';
  end if;
  if coalesce(trim(p->>'name'), '') = '' or coalesce(p->>'city', '') = '' then
    raise exception 'Add your business name and city' using errcode = '22023';
  end if;
  if (select count(*) from public.blueprints where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Lots of people are signing up: try again in a few minutes' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('sayapatri-founding'));
  select * into b from public.blueprints where contact = key for update;
  if b.id is null then
    if public.founding_left() > 0 then
      place := (select count(*) from public.vendors where founding_no is not null)::int + public.places_held() + 1;
    end if;
    insert into public.blueprints (contact, name, category, city, reserved_no) values (key, trim(p->>'name'), (p->>'category')::public.category, p->>'city', place)
    returning * into b;
    is_new := true;
  end if;
  update public.blueprints set
    updated_at = now(), phone = coalesce(v_phone, b.phone), email = coalesce(v_email, b.email),
    name = left(trim(p->>'name'), 80), person = nullif(left(trim(coalesce(p->>'person', '')), 60), ''),
    category = (p->>'category')::public.category,
    more_categories = coalesce((select array_agg(x::public.category) from jsonb_array_elements_text(p->'more_categories') x
                                 where x in (select unnest(enum_range(null::public.category))::text) and x <> p->>'category'), '{}'),
    city = left(p->>'city', 60),
    more_cities = coalesce((select array_agg(left(x, 60)) from (select x from jsonb_array_elements_text(p->'more_cities') x limit 10) y), '{}'),
    ceremonies = coalesce((select array_agg(x::public.event_kind) from jsonb_array_elements_text(p->'ceremonies') x
                            where x in (select unnest(enum_range(null::public.event_kind))::text)), '{}'),
    from_price = nullif(p->>'from_price', '')::numeric::int,
    price_unit = case when p->>'price_unit' in ('event', 'plate', 'day', 'piece', 'hour') then p->>'price_unit' end,
    capacity = nullif(p->>'capacity', '')::numeric::int,
    team_size = case when p->>'team_size' in ('1', '2-5', '6-15', '16+') then p->>'team_size' end,
    years = case when p->>'years' in ('<1', '1-3', '4-10', '10+') then p->>'years' end,
    work_from = coalesce((select array_agg(left(x, 20)) from (select x from jsonb_array_elements_text(p->'work_from') x limit 8) y), '{}'),
    instagram = nullif(left(trim(coalesce(p->>'instagram', '')), 120), ''),
    facebook = nullif(left(trim(coalesce(p->>'facebook', '')), 200), ''),
    plan_interest = case when p->>'plan_interest' in ('free', 'pro', 'premium', 'business', 'unsure') then p->>'plan_interest' end,
    note = nullif(left(trim(coalesce(p->>'note', '')), 600), ''),
    source = coalesce(b.source, nullif(left(p->>'source', 60), ''))
  where id = b.id
  returning * into b;
  return jsonb_build_object('place', b.reserved_no, 'left', public.founding_left(), 'new', is_new);
end $$;
revoke execute on function public.submit_blueprint(jsonb) from public;
grant execute on function public.submit_blueprint(jsonb) to anon, authenticated;

-- The vendor app starts a new listing from the blueprint sent with this sign-in's number or email.
create or replace function public.my_blueprint() returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(b) - 'contact' - 'source'
    from public.blueprints b join auth.users u on u.id = auth.uid()
   where b.contact in (public.norm_contact(u.phone), public.norm_contact(u.email))
   order by b.created_at limit 1;
$$;
revoke execute on function public.my_blueprint() from public, anon;
grant execute on function public.my_blueprint() to authenticated;

-- How the pre-launch is going, for the admin.
create or replace function public.prelaunch_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'vendors', (select count(*) from public.blueprints),
    'families', (select count(*) from public.launch_list where app = 'couple'),
    'held', public.places_held(),
    'left', public.founding_left(),
    'by_day', (select coalesce(jsonb_agg(d order by d->>'day'), '[]') from (
        select jsonb_build_object('day', day, 'vendors', sum(v), 'families', sum(f)) d from (
          select created_at::date as day, 1 as v, 0 as f from public.blueprints
          union all select at::date, 0, 1 from public.launch_list where app = 'couple') x group by day) y),
    'by_trade', (select coalesce(jsonb_object_agg(category, n), '{}') from (select category::text, count(*) n from public.blueprints group by 1) x),
    'by_city', (select coalesce(jsonb_object_agg(city, n), '{}') from (select city, count(*) n from public.blueprints group by 1) x),
    'plan_interest', (select coalesce(jsonb_object_agg(coalesce(plan_interest, 'unsaid'), n), '{}') from (select plan_interest, count(*) n from public.blueprints group by 1) x),
    'work_from', (select coalesce(jsonb_object_agg(w, n), '{}') from (select unnest(work_from) w, count(*) n from public.blueprints group by 1) x),
    'family_city', (select coalesce(jsonb_object_agg(coalesce(city, 'unsaid'), n), '{}') from (select city, count(*) n from public.launch_list where app = 'couple' group by 1) x),
    'family_ceremony', (select coalesce(jsonb_object_agg(coalesce(ceremony::text, 'unsaid'), n), '{}') from (select ceremony, count(*) n from public.launch_list where app = 'couple' group by 1) x),
    'family_month', (select coalesce(jsonb_object_agg(coalesce(month, 'unsaid'), n), '{}') from (select month, count(*) n from public.launch_list where app = 'couple' group by 1) x)
  );
end $$;
revoke execute on function public.prelaunch_stats() from public, anon;
grant execute on function public.prelaunch_stats() to authenticated;

-- What the privacy page promises: waitlist entries and blueprints that never became an account go
-- within a year of families opening.
create or replace function public.purge_prelaunch() returns int
language plpgsql security definer set search_path = public as $$
declare n int; m int; cutoff date := (select couples_open + 365 from public.launch where id = 1);
begin
  if current_date < cutoff then return 0; end if;
  delete from public.blueprints where vendor_id is null;
  get diagnostics n = row_count;
  delete from public.launch_list;
  get diagnostics m = row_count;
  return n + m;
end $$;
revoke execute on function public.purge_prelaunch() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sayapatri-purge-prelaunch', '0 4 1 * *', 'select public.purge_prelaunch()');
  end if;
end $$;
