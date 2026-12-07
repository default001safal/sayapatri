-- The plans, finished: Business (संस्था), limits the server keeps, and the things a bigger business
-- needs — spaces with their own calendars, branches in other cities, more than one trade, and a
-- team that signs in to the same business.
--
--   · public.plan_limits      what each plan includes. Change a row to change a plan; no app update.
--   · vendors.extra_*         spaces, branches and trades bought on top of Business. Only the server
--                             or an admin sets them.
--   · vendor_allowance(v)     what a business may have today: its plan's limits plus what it bought.
--   · limits                  adding a photo, package, trade, space, branch or teammate past the
--                             allowance is refused by the database, not just hidden by the app.
--                             Errors start "plan_limit:" so the apps can say which.
--   · vendor_spaces           halls, lawns or teams, each with a calendar (space_availability). The
--                             business's own calendar (vendor_availability) stays the main one.
--   · vendor_branches         the same business in another area or city.
--   · vendor_categories       trades beyond the main one (a venue that also caters).
--   · vendor_members          teammates. They do the daily work: requests, quotes, calendar, photos,
--                             prices. Only the owner sees verification papers and payouts, and only
--                             the owner invites or removes people.
--   · founding venues         get Business, not Premium, until the founding date.
--
-- Something bought and later not paid for isn't deleted: past the allowance, extra spaces, branches
-- and trades stop showing to families, and extra teammates can't sign in, until it's renewed.
--
-- Paste after 20261207000000_business_plan_enum.sql. Safe to run twice.

-- ============================================================================================
-- Prices and what each plan includes
-- ============================================================================================

alter table public.launch
  add column if not exists business_price int not null default 9000,   -- rupees a month, VAT included
  add column if not exists space_price int not null default 3500,      -- each space past the included ones
  add column if not exists branch_price int not null default 6000,
  add column if not exists category_price int not null default 2500;
grant update (business_price, space_price, branch_price, category_price) on public.launch to authenticated;

create table if not exists public.plan_limits (
  plan public.vendor_plan primary key,
  photos int,                 -- null: no limit
  packages int,
  categories int not null,    -- trades, the main one included
  spaces int not null,        -- calendars besides the main one
  branches int not null,      -- areas besides the main one
  logins int not null         -- people, the owner included
);
insert into public.plan_limits (plan, photos, packages, categories, spaces, branches, logins) values
  ('free',     8,    2, 1, 0, 0, 1),
  ('pro',      null, 4, 1, 0, 0, 2),
  ('premium',  null, 4, 2, 0, 0, 5),
  ('business', null, 4, 3, 2, 1, 10)
on conflict (plan) do nothing;
alter table public.plan_limits enable row level security;
drop policy if exists "anyone reads the plans" on public.plan_limits;
create policy "anyone reads the plans" on public.plan_limits for select using (true);
revoke all on public.plan_limits from anon, authenticated;
grant select on public.plan_limits to anon, authenticated;

alter table public.vendors
  add column if not exists extra_spaces int not null default 0 check (extra_spaces >= 0),
  add column if not exists extra_branches int not null default 0 check (extra_branches >= 0),
  add column if not exists extra_categories int not null default 0 check (extra_categories >= 0);
-- Readable like the plan; not in any update grant, so a vendor can't give themselves more.
grant select (extra_spaces, extra_branches, extra_categories) on public.vendors to anon, authenticated;

-- What a business may have today. Extras count only while it's on Business.
create or replace function public.vendor_allowance(v uuid)
returns table (plan public.vendor_plan, photos int, packages int, categories int, spaces int, branches int, logins int)
language sql stable security definer set search_path = public as $$
  with p as (select public.plan_now(x.plan, x.plan_until) as plan, x.extra_spaces, x.extra_branches, x.extra_categories
               from public.vendors x where x.id = v)
  select p.plan, l.photos, l.packages,
         l.categories + case when p.plan = 'business' then p.extra_categories else 0 end,
         l.spaces + case when p.plan = 'business' then p.extra_spaces else 0 end,
         l.branches + case when p.plan = 'business' then p.extra_branches else 0 end,
         l.logins
    from p join public.plan_limits l on l.plan = p.plan;
$$;
revoke execute on function public.vendor_allowance(uuid) from public, anon;
grant execute on function public.vendor_allowance(uuid) to authenticated;

-- ============================================================================================
-- The team
-- ============================================================================================

create table if not exists public.vendor_members (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  added_at timestamptz not null default now(),
  added_by uuid references auth.users (id) on delete set null,
  primary key (vendor_id, user_id)
);
create index if not exists vendor_members_user on public.vendor_members (user_id);
alter table public.vendor_members enable row level security;
revoke all on public.vendor_members from anon, authenticated;   -- only through the functions below

create table if not exists public.team_invites (
  code text primary key,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);
alter table public.team_invites enable row level security;
revoke all on public.team_invites from anon, authenticated;

-- The owner, and nobody else: verification papers, payouts, the team itself.
create or replace function public.owns_vendor(v uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vendors where id = v and owner_id = auth.uid());
$$;
revoke execute on function public.owns_vendor(uuid) from public, anon;
grant execute on function public.owns_vendor(uuid) to authenticated;

-- The owner, or a teammate within the plan's logins (the earliest added first). Every policy that
-- lets "the vendor" do something goes through this, so teammates do the daily work.
create or replace function public.is_vendor_owner(v uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vendors where id = v and owner_id = auth.uid())
      or exists (
        select 1 from public.vendor_members m
         where m.vendor_id = v and m.user_id = auth.uid()
           and 1 + (select count(*) from public.vendor_members o
                     where o.vendor_id = v and (o.added_at, o.user_id) < (m.added_at, m.user_id))
               < coalesce((select a.logins from public.vendor_allowance(v) a), 1));
$$;

-- The business this person works on: their own first, then one they're a teammate of.
create or replace function public.my_vendor_id() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select id from public.vendors where owner_id = auth.uid() and archived_at is null order by created_at limit 1),
    (select v.id from public.vendor_members m join public.vendors v on v.id = m.vendor_id
      where m.user_id = auth.uid() and v.archived_at is null and public.is_vendor_owner(v.id)
      order by m.added_at limit 1));
$$;
revoke execute on function public.my_vendor_id() from public, anon;
grant execute on function public.my_vendor_id() to authenticated;

-- A draft listing is visible to its whole team, not just the owner.
create or replace function public.vendor_visible(v uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vendors where id = v and published) or public.is_vendor_owner(v) or public.is_admin();
$$;

-- Teammates see and edit the listing like the owner. The owner column stays unreadable and out of
-- the update grants, so nobody can hand the business to someone else.
drop policy if exists "published vendors" on public.vendors;
create policy "published vendors" on public.vendors for select
  using (published or owner_id = auth.uid() or public.is_vendor_owner(id) or public.is_admin());
drop policy if exists "vendor owner edits" on public.vendors;
create policy "vendor owner edits" on public.vendors for update
  using (public.is_vendor_owner(id)) with check (public.is_vendor_owner(id));

-- Owner only: verification and its papers, payouts.
drop policy if exists "vendor reads own verification" on public.vendor_verifications;
create policy "vendor reads own verification" on public.vendor_verifications for select
  using (public.owns_vendor(vendor_id) or public.is_admin());
drop policy if exists "vendor starts verification" on public.vendor_verifications;
create policy "vendor starts verification" on public.vendor_verifications for insert
  with check (public.owns_vendor(vendor_id) and status in ('draft', 'submitted'));
drop policy if exists "vendor edits until approved" on public.vendor_verifications;
create policy "vendor edits until approved" on public.vendor_verifications for update
  using (public.owns_vendor(vendor_id) and status in ('draft', 'submitted', 'needs_more'))
  with check (public.owns_vendor(vendor_id) and status in ('draft', 'submitted', 'needs_more'));
drop policy if exists "vendor docs upload" on storage.objects;
create policy "vendor docs upload" on storage.objects for insert with check (
  bucket_id = 'vendor-docs' and public.owns_vendor(public.try_uuid((storage.foldername(name))[1])));
drop policy if exists "vendor docs read" on storage.objects;
create policy "vendor docs read" on storage.objects for select using (
  bucket_id = 'vendor-docs' and (public.owns_vendor(public.try_uuid((storage.foldername(name))[1])) or public.is_admin()));
drop policy if exists "payouts: admins, and the vendor" on public.payouts;
create policy "payouts: admins, and the vendor" on public.payouts for select
  using (public.is_admin() or public.owns_vendor(vendor_id));

-- Requests and asks reach the whole team.
drop function if exists public.my_requests();
create function public.my_requests()
returns table (
  id uuid, vendor_id uuid, date_bs text, guests int, status public.request_status, source text,
  package_id uuid, quote jsonb, quote_amount int, hold_until timestamptz, visit_at timestamptz,
  created_at timestamptz, updated_at timestamptz,
  bride_name text, groom_name text, planner_role text, city text, abroad boolean, lives_in text, budget text,
  plan text, lives_city text, celebration_kind text, celebration_country text, celebration_city text,
  event_kind text, subject_name text, event_title text
)
language sql stable security definer set search_path = public as $$
  select r.id, r.vendor_id, r.date_bs, r.guests, r.status, r.source, r.package_id, r.quote, r.quote_amount,
         r.hold_until, r.visit_at, r.created_at, r.updated_at,
         w.bride_name, w.groom_name, w.planner_role, w.city, w.abroad, w.lives_in, w.budget,
         w.plan, w.lives_city, c.kind, c.country, c.city,
         w.kind::text, w.subject_name, public.event_title(w)
    from public.requests r
    join public.weddings w on w.id = r.wedding_id
    left join public.celebrations c on c.id = r.celebration_id
   where public.is_vendor_owner(r.vendor_id)
   order by r.updated_at desc;
$$;
revoke execute on function public.my_requests() from public, anon;
grant execute on function public.my_requests() to authenticated;

create or replace function public.my_asks()
returns table (id uuid, date_bs text, guests int, note text, created_at timestamptz, kind public.event_kind, city text)
language sql stable security definer set search_path = public as $$
  select a.id, a.date_bs, a.guests, a.note, a.created_at, w.kind, w.city
    from public.vendor_asks a
    join public.weddings w on w.id = a.wedding_id
   where public.is_vendor_owner(a.vendor_id) and a.status in ('new', 'sent')
   order by a.created_at desc;
$$;
revoke execute on function public.my_asks() from public, anon;
grant execute on function public.my_asks() to authenticated;

-- An invite code for one teammate, good for a week. Owner only, and only with a login to spare.
create or replace function public.invite_teammate() returns text
language plpgsql security definer set search_path = public as $$
declare v uuid := public.my_vendor_id(); new_code text; used int; cap int;
begin
  if v is null or not public.owns_vendor(v) then
    raise exception 'Only the owner can invite people' using errcode = '42501';
  end if;
  select logins into cap from public.vendor_allowance(v);
  select 1 + count(*) into used from public.vendor_members where vendor_id = v;
  if used >= coalesce(cap, 1) then
    raise exception 'plan_limit:logins:%', coalesce(cap, 1) using errcode = 'P0001';
  end if;
  loop
    -- Hex, so nothing to misread over the phone: no O, I or L.
    new_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.team_invites i where i.code = new_code);
  end loop;
  insert into public.team_invites (code, vendor_id, created_by) values (new_code, v, auth.uid());
  return new_code;
end $$;
revoke execute on function public.invite_teammate() from public, anon;
grant execute on function public.invite_teammate() to authenticated;

-- Join a business with the owner's code. Returns the business.
create or replace function public.join_team(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare i public.team_invites; used int; cap int;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into i from public.team_invites where code = upper(trim(p_code)) for update;
  if i.code is null or i.used_at is not null or i.expires_at < now() then
    raise exception 'That code doesn’t work. Ask for a new one' using errcode = '22023';
  end if;
  if exists (select 1 from public.vendors where owner_id = auth.uid() and archived_at is null) then
    raise exception 'This number already has its own business on Sayapatri' using errcode = '22023';
  end if;
  if exists (select 1 from public.vendors where id = i.vendor_id and owner_id = auth.uid())
     or exists (select 1 from public.vendor_members where vendor_id = i.vendor_id and user_id = auth.uid()) then
    return i.vendor_id;
  end if;
  perform pg_advisory_xact_lock(hashtext('sayapatri-team-' || i.vendor_id::text));
  select logins into cap from public.vendor_allowance(i.vendor_id);
  select 1 + count(*) into used from public.vendor_members where vendor_id = i.vendor_id;
  if used >= coalesce(cap, 1) then
    raise exception 'plan_limit:logins:%', coalesce(cap, 1) using errcode = 'P0001';
  end if;
  insert into public.vendor_members (vendor_id, user_id, added_by) values (i.vendor_id, auth.uid(), i.created_by);
  update public.team_invites set used_by = auth.uid(), used_at = now() where code = i.code;
  return i.vendor_id;
end $$;
revoke execute on function public.join_team(text) from public, anon;
grant execute on function public.join_team(text) to authenticated;

-- Everyone on the business, for its team screen. Phone numbers show only their last three digits.
create or replace function public.my_team()
returns table (user_id uuid, name text, phone_end text, is_owner boolean, is_me boolean, active boolean, added_at timestamptz)
language sql stable security definer set search_path = public as $$
  with v as (select public.my_vendor_id() as id)
  select x.user_id, p.full_name, right(coalesce(p.phone, u.phone, ''), 3), x.is_owner, x.user_id = auth.uid(),
         x.is_owner or x.n + 1 < coalesce((select a.logins from public.vendor_allowance(v.id) a), 1), x.added_at
    from v
    join lateral (
      select o.owner_id as user_id, true as is_owner, o.created_at as added_at, -1::bigint as n
        from public.vendors o where o.id = v.id
      union all
      select m.user_id, false, m.added_at, row_number() over (order by m.added_at, m.user_id) - 1
        from public.vendor_members m where m.vendor_id = v.id
    ) x on true
    left join public.profiles p on p.id = x.user_id
    left join auth.users u on u.id = x.user_id
   where v.id is not null and public.is_vendor_owner(v.id)
   order by x.is_owner desc, x.added_at;
$$;
revoke execute on function public.my_team() from public, anon;
grant execute on function public.my_team() to authenticated;

-- The owner removes a teammate; a teammate can remove themselves.
create or replace function public.remove_teammate(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := public.my_vendor_id();
begin
  if v is null or not (public.owns_vendor(v) or p_user = auth.uid()) then
    raise exception 'Only the owner can remove people' using errcode = '42501';
  end if;
  delete from public.vendor_members where vendor_id = v and user_id = p_user;
end $$;
revoke execute on function public.remove_teammate(uuid) from public, anon;
grant execute on function public.remove_teammate(uuid) to authenticated;

-- ============================================================================================
-- Spaces, branches and more trades
-- ============================================================================================

create table if not exists public.vendor_spaces (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),     -- "Banquet hall", "Team B"
  capacity int check (capacity is null or capacity > 0),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists vendor_spaces_vendor on public.vendor_spaces (vendor_id, sort);

create table if not exists public.space_availability (
  space_id uuid not null references public.vendor_spaces (id) on delete cascade,
  date_bs text not null check (date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  date_ad date not null,
  status public.availability not null default 'free',
  primary key (space_id, date_bs)
);

create table if not exists public.vendor_branches (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  area text not null check (char_length(area) between 1 and 60),     -- a city, as vendors.area
  place text check (place is null or char_length(place) <= 80),      -- the neighbourhood
  created_at timestamptz not null default now(),
  unique (vendor_id, area, place)
);

create table if not exists public.vendor_categories (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  category public.category not null,
  created_at timestamptz not null default now(),
  primary key (vendor_id, category)
);
create index if not exists vendor_categories_category on public.vendor_categories (category);

-- Whether an extra (space, branch or trade) is within what the business has today: the earliest
-- ones count first. Families only see those; the team sees all of them.
create or replace function public.extra_shown(v uuid, kind text, at timestamptz, key text) returns boolean
language sql stable security definer set search_path = public as $$
  select case kind
    when 'space' then (select count(*) from public.vendor_spaces s where s.vendor_id = v and (s.created_at, s.id::text) < (at, key))
                      < (select a.spaces from public.vendor_allowance(v) a)
    when 'branch' then (select count(*) from public.vendor_branches b where b.vendor_id = v and (b.created_at, b.id::text) < (at, key))
                      < (select a.branches from public.vendor_allowance(v) a)
    when 'category' then (select count(*) from public.vendor_categories c where c.vendor_id = v and (c.created_at, c.category::text) < (at, key))
                      < (select a.categories - 1 from public.vendor_allowance(v) a)
    else false end;
$$;
grant execute on function public.extra_shown(uuid, text, timestamptz, text) to anon, authenticated;

alter table public.vendor_spaces enable row level security;
alter table public.space_availability enable row level security;
alter table public.vendor_branches enable row level security;
alter table public.vendor_categories enable row level security;

drop policy if exists "spaces read" on public.vendor_spaces;
create policy "spaces read" on public.vendor_spaces for select using (
  public.is_vendor_owner(vendor_id) or public.is_admin()
  or (public.vendor_visible(vendor_id) and public.extra_shown(vendor_id, 'space', created_at, id::text)));
drop policy if exists "spaces write" on public.vendor_spaces;
create policy "spaces write" on public.vendor_spaces for all
  using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));

drop policy if exists "space days read" on public.space_availability;
create policy "space days read" on public.space_availability for select using (
  exists (select 1 from public.vendor_spaces s where s.id = space_id));   -- as visible as its space
drop policy if exists "space days write" on public.space_availability;
create policy "space days write" on public.space_availability for all
  using (exists (select 1 from public.vendor_spaces s where s.id = space_id and public.is_vendor_owner(s.vendor_id)))
  with check (exists (select 1 from public.vendor_spaces s where s.id = space_id and public.is_vendor_owner(s.vendor_id)));

drop policy if exists "branches read" on public.vendor_branches;
create policy "branches read" on public.vendor_branches for select using (
  public.is_vendor_owner(vendor_id) or public.is_admin()
  or (public.vendor_visible(vendor_id) and public.extra_shown(vendor_id, 'branch', created_at, id::text)));
drop policy if exists "branches write" on public.vendor_branches;
create policy "branches write" on public.vendor_branches for all
  using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));

drop policy if exists "trades read" on public.vendor_categories;
create policy "trades read" on public.vendor_categories for select using (
  public.is_vendor_owner(vendor_id) or public.is_admin()
  or (public.vendor_visible(vendor_id) and public.extra_shown(vendor_id, 'category', created_at, category::text)));
drop policy if exists "trades write" on public.vendor_categories;
create policy "trades write" on public.vendor_categories for all
  using (public.is_vendor_owner(vendor_id)) with check (public.is_vendor_owner(vendor_id));

revoke all on public.vendor_spaces, public.space_availability, public.vendor_branches, public.vendor_categories from anon, authenticated;
grant select on public.vendor_spaces, public.space_availability, public.vendor_branches, public.vendor_categories to anon, authenticated;
grant insert, delete on public.vendor_spaces, public.space_availability, public.vendor_branches, public.vendor_categories to authenticated;
grant update (name, capacity, sort) on public.vendor_spaces to authenticated;
grant update (status, date_ad) on public.space_availability to authenticated;
grant update (area, place) on public.vendor_branches to authenticated;

-- ============================================================================================
-- Limits the database keeps
-- ============================================================================================

-- Runs before each new photo, package, space, branch or trade. The server and admins (importing
-- listings, fixing things) aren't limited; vendors and their teams are.
create or replace function public.within_plan() returns trigger
language plpgsql security definer set search_path = public as $$
declare a record; have int; cap int; what text := tg_argv[0];
begin
  -- A security definer function runs as its owner, so ask which role the request came in as.
  if coalesce(current_setting('role', true), 'none') not in ('anon', 'authenticated') or public.is_admin() then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('sayapatri-limit-' || what || new.vendor_id::text));
  select * into a from public.vendor_allowance(new.vendor_id);
  if what = 'photos' then
    cap := a.photos; select count(*) into have from public.vendor_photos where vendor_id = new.vendor_id;
  elsif what = 'packages' then
    cap := a.packages; select count(*) into have from public.vendor_packages where vendor_id = new.vendor_id;
  elsif what = 'spaces' then
    cap := a.spaces; select count(*) into have from public.vendor_spaces where vendor_id = new.vendor_id;
  elsif what = 'branches' then
    cap := a.branches; select count(*) into have from public.vendor_branches where vendor_id = new.vendor_id;
  elsif what = 'categories' then
    -- The main trade counts as one, and can't be added again as an extra.
    if exists (select 1 from public.vendors where id = new.vendor_id and category = new.category) then
      raise exception 'That’s already your main trade' using errcode = '23505';
    end if;
    cap := a.categories - 1; select count(*) into have from public.vendor_categories where vendor_id = new.vendor_id;
  end if;
  if cap is not null and have >= cap then
    raise exception 'plan_limit:%:%', what, cap using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists within_plan on public.vendor_photos;
create trigger within_plan before insert on public.vendor_photos for each row execute function public.within_plan('photos');
drop trigger if exists within_plan on public.vendor_packages;
create trigger within_plan before insert on public.vendor_packages for each row execute function public.within_plan('packages');
drop trigger if exists within_plan on public.vendor_spaces;
create trigger within_plan before insert on public.vendor_spaces for each row execute function public.within_plan('spaces');
drop trigger if exists within_plan on public.vendor_branches;
create trigger within_plan before insert on public.vendor_branches for each row execute function public.within_plan('branches');
drop trigger if exists within_plan on public.vendor_categories;
create trigger within_plan before insert on public.vendor_categories for each row execute function public.within_plan('categories');

-- ============================================================================================
-- Founding venues get Business
-- ============================================================================================

create or replace function public.assign_founding() returns trigger
language plpgsql set search_path = public as $$
declare place int; until date;
begin
  if tg_op = 'INSERT' then
    if current_user in ('anon', 'authenticated') then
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
  place := public.take_founding_place();
  if place is not null then
    select founding_until into until from public.launch where id = 1;
    new.founding_no := place;
    new.plan := case when new.category = 'venue' then 'business' else 'premium' end;
    new.plan_until := until;
  end if;
  return new;
end $$;

-- Venues that already have a founding place move up.
update public.vendors set plan = 'business'
 where founding_no is not null and category = 'venue' and plan = 'premium';

-- ============================================================================================
-- Notifications reach the team; quotes families haven't answered get a nudge
-- ============================================================================================

-- The owner and every teammate who can sign in today.
create or replace function public.team_ids(v uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select owner_id from public.vendors where id = v and owner_id is not null
  union
  select m.user_id from (
    select user_id, row_number() over (order by added_at, user_id) as n from public.vendor_members where vendor_id = v
  ) m
   where m.n + 1 <= coalesce((select a.logins from public.vendor_allowance(v) a), 1);
$$;
revoke execute on function public.team_ids(uuid) from public, anon, authenticated;

-- As in co-plan (family members choose what they hear), with the vendor side widened to the team.
create or replace function public.notify_side(p_request uuid, p_side text, p_except uuid, p_kind text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.requests; cat public.category;
begin
  select * into r from public.requests where id = p_request;
  select category into cat from public.vendors where id = r.vendor_id;
  insert into public.notifications (user_id, kind, title, body, data, push)
  select u.id, p_kind, p_title, p_body, jsonb_build_object('request_id', p_request),
         coalesce(pr.notify_replies, true) and (p_side = 'vendor' or public.member_wants_push(r.wedding_id, u.id, p_kind, cat))
    from (
      select w.owner_id as id from public.weddings w where w.id = r.wedding_id and p_side = 'couple'
      union
      select m.user_id from public.wedding_members m where m.wedding_id = r.wedding_id and p_side = 'couple'
      union
      select t from public.team_ids(r.vendor_id) t where p_side = 'vendor'
    ) u
    join public.profiles pr on pr.id = u.id
   where u.id is not null and u.id is distinct from p_except;
end $$;
revoke execute on function public.notify_side(uuid, text, uuid, text, text, text) from public, anon, authenticated;

-- Premium and Business: a family that hasn't answered a quote in three days hears about it, once.
-- This is what "a person follows up" used to promise, done by the server.
alter table public.requests add column if not exists family_nudged_at timestamptz;
create or replace function public.nudge_quotes() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select q.id, q.date_bs, v.name
      from public.requests q join public.vendors v on v.id = q.vendor_id
     where q.status = 'replied' and q.quote is not null and q.family_nudged_at is null
       and q.updated_at < now() - interval '3 days' and q.updated_at > now() - interval '14 days'
       and public.plan_now(v.plan, v.plan_until) in ('premium', 'business')
     for update of q skip locked
  loop
    perform public.notify_side(r.id, 'couple', null, 'quote_waiting', r.name || ' is waiting on you',
      'Their quote for ' || public.bs_label(r.date_bs) || ' is still open. Hold the date, ask a question, or say no thanks: they’ll know where they stand.');
    update public.requests set family_nudged_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.nudge_quotes() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sayapatri-nudge-quotes', '7 * * * *', 'select public.nudge_quotes()');
  end if;
end $$;

-- ============================================================================================
-- Search and Mala see spaces and branches
-- ============================================================================================

-- Free on a day: the main calendar is open, or any space within the plan is.
create or replace function public.vendor_free_on(p_vendor uuid, p_date_bs text)
returns boolean language sql stable set search_path = public as $$
  select not exists (
    select 1 from public.vendor_availability a
    where a.vendor_id = p_vendor and a.date_bs = p_date_bs and a.status in ('booked', 'pending')
  ) or exists (
    select 1 from public.vendor_spaces s
     where s.vendor_id = p_vendor and public.extra_shown(s.vendor_id, 'space', s.created_at, s.id::text)
       and not exists (select 1 from public.space_availability d
                        where d.space_id = s.id and d.date_bs = p_date_bs and d.status in ('booked', 'pending'))
  );
$$;

-- Works a city: as before, or has a branch there (within the plan).
create or replace function public.vendor_serves(v public.vendors, p_country text, p_city text) returns boolean
language sql stable set search_path = public as $$
  select case
    when p_country is null then true
    when v.category::text = 'video_invites' then true
    when v.country = p_country then v.reach in ('country', 'abroad') or p_city is null or public.same_area(v.area, p_city)
      or exists (select 1 from public.vendor_branches b
                  where b.vendor_id = v.id and public.same_area(b.area, p_city)
                    and public.extra_shown(b.vendor_id, 'branch', b.created_at, b.id::text))
    else v.reach = 'abroad'
  end;
$$;
revoke execute on function public.vendor_serves(public.vendors, text, text) from public, anon, authenticated;
