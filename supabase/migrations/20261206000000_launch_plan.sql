-- The launch plan: vendors open first (Magh 1, 2083), couples a month later (Falgun 1, 2083).
--
--   · public.launch       one row of dates and limits, read by both apps; change it to move a date
--                         without an app update.
--   · vendor plans        free, pro, premium. The first 1,000 businesses to sign up or claim a
--                         listing are founding vendors: Premium free until the founding date, then
--                         Pro at the founding price for a year. Nobody can set their own plan.
--   · public.launch_list  couples who want to hear on opening day (write-only from the apps).
--   · reminders           a request left unanswered for two hours nudges the vendor, once.
--   · my_vendor_stats()   what Sayapatri brought a vendor: views, saves, requests, replies, bookings.

-- ============================================================================================
-- Launch dates and limits
-- ============================================================================================

create table if not exists public.launch (
  id int primary key default 1 check (id = 1),
  vendors_open date not null,          -- the vendor app and web open
  couples_open date not null,          -- the couple app and web open; before it they show "Opening soon"
  founding_cap int not null,           -- how many founding vendors
  founding_until date not null,        -- founding vendors' free Premium ends
  founding_pro_price int not null,     -- what Pro costs them for the year after, in rupees a month
  pro_price int not null,              -- rupees a month
  premium_price int not null,
  updated_at timestamptz not null default now()
);
insert into public.launch (id, vendors_open, couples_open, founding_cap, founding_until, founding_pro_price, pro_price, premium_price)
values (1, '2027-01-15', '2027-02-13', 1000, '2027-07-17', 750, 1500, 4500)
on conflict (id) do nothing;
alter table public.launch enable row level security;
drop policy if exists "anyone reads the launch" on public.launch;
create policy "anyone reads the launch" on public.launch for select using (true);
drop policy if exists "admins change the launch" on public.launch;
create policy "admins change the launch" on public.launch for update using (public.is_admin()) with check (public.is_admin());
revoke all on public.launch from anon, authenticated;
grant select on public.launch to anon, authenticated;
grant update (vendors_open, couples_open, founding_cap, founding_until, founding_pro_price, pro_price, premium_price) on public.launch to authenticated;

-- ============================================================================================
-- Vendor plans and the first 1,000
-- ============================================================================================

do $$ begin
  create type public.vendor_plan as enum ('free', 'pro', 'premium');
exception when duplicate_object then null; end $$;

alter table public.vendors
  add column if not exists plan public.vendor_plan not null default 'free',
  add column if not exists plan_until date,                 -- when this plan (or the free Premium months) ends
  add column if not exists founding_no int unique;          -- 1 to 1,000: their place among the first
-- Public: Featured spots and offers on Discover follow the plan. Only the server changes it:
-- the owner's update grants (vendor_side, abroad) don't include these columns.
grant select (plan, plan_until, founding_no) on public.vendors to anon, authenticated;

-- The next founding place, if any are left. Counts every business, so it runs as the owner of the
-- table rather than the caller, who can only see published listings.
create or replace function public.take_founding_place() returns int
language plpgsql security definer set search_path = public as $$
declare cap int; taken int;
begin
  perform pg_advisory_xact_lock(hashtext('sayapatri-founding'));
  select founding_cap into cap from public.launch where id = 1;
  select count(*) into taken from public.vendors where founding_no is not null;
  return case when cap is not null and taken < cap then taken + 1 end;
end $$;
-- Callable by signed-in users only through the trigger above; on its own it changes nothing.
revoke execute on function public.take_founding_place() from public, anon;
grant execute on function public.take_founding_place() to authenticated;

-- A business gets its place when it first has an owner: made in the vendor app, or claimed from a
-- listing we made. The plan is always set here, whatever the app sent; only the server or an admin
-- moves it afterwards. Runs as the caller, so it can tell a vendor's own update from the server's.
create or replace function public.assign_founding() returns trigger
language plpgsql set search_path = public as $$
declare place int; until date;
begin
  if tg_op = 'INSERT' then
    if current_user in ('anon', 'authenticated') then
      new.plan := 'free'; new.plan_until := null; new.founding_no := null;
    end if;
  elsif (new.plan is distinct from old.plan or new.plan_until is distinct from old.plan_until or new.founding_no is distinct from old.founding_no)
        and current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.plan := old.plan; new.plan_until := old.plan_until; new.founding_no := old.founding_no;
  end if;
  if new.owner_id is null or new.founding_no is not null or (tg_op = 'UPDATE' and old.owner_id is not null) then
    return new;
  end if;
  place := public.take_founding_place();
  if place is not null then
    select founding_until into until from public.launch where id = 1;
    new.founding_no := place; new.plan := 'premium'; new.plan_until := until;
  end if;
  return new;
end $$;
drop trigger if exists assign_founding on public.vendors;
create trigger assign_founding before insert or update on public.vendors for each row execute function public.assign_founding();

-- How many founding places are left, for the vendor app and the sign-up page.
create or replace function public.founding_left() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, l.founding_cap - (select count(*) from public.vendors where founding_no is not null))::int
    from public.launch l where l.id = 1;
$$;
grant execute on function public.founding_left() to anon, authenticated;

-- The plan a vendor is on today: a plan past its end date is Free until it's renewed.
create or replace function public.plan_now(p_plan public.vendor_plan, p_until date) returns public.vendor_plan
language sql immutable as $$
  select case when p_plan = 'free' or (p_until is not null and p_until < current_date) then 'free'::public.vendor_plan else p_plan end;
$$;
revoke execute on function public.plan_now(public.vendor_plan, date) from public, anon, authenticated;

-- ============================================================================================
-- Couples who want to hear on opening day
-- ============================================================================================

create table if not exists public.launch_list (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  contact text not null check (length(contact) between 5 and 120),   -- an email or a phone number
  city text check (city is null or length(city) <= 60),
  app text not null default 'couple' check (app in ('couple', 'vendor')),
  unique (contact, app)
);
alter table public.launch_list enable row level security;
drop policy if exists "anyone joins the list" on public.launch_list;
create policy "anyone joins the list" on public.launch_list for insert to anon, authenticated with check (true);
drop policy if exists "admins read the list" on public.launch_list;
create policy "admins read the list" on public.launch_list for select using (public.is_admin());
revoke all on public.launch_list from anon, authenticated;
grant insert (contact, city, app) on public.launch_list to anon, authenticated;
grant select on public.launch_list to authenticated;

-- ============================================================================================
-- Leads: a request nobody has answered in two hours nudges the vendor, once
-- ============================================================================================

alter table public.requests add column if not exists vendor_nudged_at timestamptz;
create or replace function public.nudge_unanswered() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select q.id, q.date_bs
      from public.requests q
     where q.status = 'waiting' and q.vendor_nudged_at is null
       and q.created_at < now() - interval '2 hours' and q.created_at > now() - interval '3 days'
     for update of q skip locked
  loop
    perform public.notify_side(r.id, 'vendor', null, 'request_waiting', 'A family is waiting on you',
      'They asked about ' || public.bs_label(r.date_bs) || ' two hours ago. A quick yes or no keeps you near the top for them.');
    update public.requests set vendor_nudged_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.nudge_unanswered() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sayapatri-nudge-unanswered', '*/15 * * * *', 'select public.nudge_unanswered()');
  end if;
end $$;

-- ============================================================================================
-- What Sayapatri brought a vendor
-- ============================================================================================

create or replace function public.my_vendor_stats(p_days int default 30)
returns table (views bigint, saves bigint, requests bigint, replied bigint, booked bigint)
language sql stable security definer set search_path = public as $$
  with me as (select public.my_vendor_id() as id), since as (select now() - make_interval(days => greatest(1, least(p_days, 366))) as at)
  select
    (select count(*) from public.events e, me, since where e.app = 'couple' and e.name = 'vendor_viewed' and e.props->>'vendor' = me.id::text and e.at >= since.at),
    (select count(*) from public.shortlist s, me, since where s.vendor_id = me.id and s.created_at >= since.at),
    (select count(*) from public.requests q, me, since where q.vendor_id = me.id and q.created_at >= since.at),
    (select count(*) from public.requests q, me, since where q.vendor_id = me.id and q.created_at >= since.at and q.status <> 'waiting'),
    (select count(*) from public.requests q, me, since where q.vendor_id = me.id and q.created_at >= since.at and q.status = 'booked');
$$;
revoke execute on function public.my_vendor_stats(int) from public, anon;
grant execute on function public.my_vendor_stats(int) to authenticated;
