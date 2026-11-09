-- Nepalis abroad, and the vendors who serve them.
--
-- A wedding is now one or more celebrations, each with its own place and date: an engagement in
-- Dallas and the wedding in Kathmandu, say. Vendors have a country, a home area, how far they go
-- (just their area, anywhere in their country, or abroad too, which covers Nepal for a vendor
-- abroad), whether they ship abroad, and the currency they price in. Prices stay in the vendor's
-- own currency; fx_rates turns them into rupees where totals or budgets need one money.
--
-- Places abroad are named metros ("Dallas–Fort Worth"), not coordinates: a vendor serves their
-- metro, or their whole country, which is honest without geocoding anyone.
--
-- Safe to run again: everything is "if not exists", "or replace" or dropped first.

-- ============================================================================================
-- Money
-- ============================================================================================

create table if not exists public.fx_rates (
  currency text primary key check (currency ~ '^[A-Z]{3}$'),
  npr numeric not null check (npr > 0),      -- rupees for one unit of this currency
  updated_at timestamptz not null default now()
);
alter table public.fx_rates enable row level security;
drop policy if exists "rates read" on public.fx_rates;
create policy "rates read" on public.fx_rates for select using (true);
drop policy if exists "admin writes rates" on public.fx_rates;
create policy "admin writes rates" on public.fx_rates for all using (public.is_admin()) with check (public.is_admin());

-- Approximate, November 2026. The team updates these; nothing here is charged at these rates.
insert into public.fx_rates (currency, npr) values
  ('NPR', 1), ('USD', 150), ('GBP', 190), ('EUR', 162), ('AUD', 98), ('CAD', 108),
  ('JPY', 1.0), ('QAR', 41), ('AED', 41), ('KRW', 0.11), ('INR', 1.6)
on conflict (currency) do nothing;

-- An amount in rupees, for comparing and adding across currencies.
create or replace function public.to_npr(p_amount numeric, p_currency text) returns numeric
language sql stable set search_path = public as $$
  select p_amount * coalesce((select npr from public.fx_rates where currency = coalesce(p_currency, 'NPR')), 1);
$$;
revoke execute on function public.to_npr(numeric, text) from public, anon, authenticated;

-- ============================================================================================
-- Vendors: where they are, how far they go, what they price in
-- ============================================================================================

alter table public.vendors add column if not exists country text not null default 'NP';
alter table public.vendors add column if not exists currency text not null default 'NPR';
alter table public.vendors add column if not exists reach text not null default 'local';
alter table public.vendors add column if not exists ships_abroad boolean not null default false;
alter table public.vendors add column if not exists languages text[] not null default '{}';
alter table public.vendors drop constraint if exists vendors_country_check;
alter table public.vendors add constraint vendors_country_check check (country ~ '^[A-Z]{2}$');
alter table public.vendors drop constraint if exists vendors_reach_check;
alter table public.vendors add constraint vendors_reach_check check (reach in ('local', 'country', 'abroad'));
alter table public.vendors drop constraint if exists vendors_currency_fkey;
alter table public.vendors add constraint vendors_currency_fkey foreign key (currency) references public.fx_rates (currency);
create index if not exists vendors_place on public.vendors (country, area) where published;

grant update (country, currency, reach, ships_abroad, languages) on public.vendors to authenticated;

-- Cards and gifts are priced by the piece. A piece is one per family: guests ÷ 3, rounded up.
alter table public.vendor_prices drop constraint if exists vendor_prices_unit_check;
alter table public.vendor_prices add constraint vendor_prices_unit_check check (unit in ('plate', 'day', 'person', 'event', 'piece'));
alter table public.vendor_packages drop constraint if exists vendor_packages_unit_check;
alter table public.vendor_packages add constraint vendor_packages_unit_check check (unit in ('plate', 'event', 'piece'));

-- The valley is one place: a Lalitpur vendor works a Kathmandu wedding.
create or replace function public.same_area(a text, b text) returns boolean
language sql immutable as $$
  select a = b or (a in ('Kathmandu', 'Lalitpur', 'Bhaktapur') and b in ('Kathmandu', 'Lalitpur', 'Bhaktapur'));
$$;
revoke execute on function public.same_area(text, text) from public, anon, authenticated;

-- Does this vendor work a celebration in this country and city? Video invites are made online,
-- so they work anywhere.
create or replace function public.vendor_serves(v public.vendors, p_country text, p_city text) returns boolean
language sql stable set search_path = public as $$
  select case
    when p_country is null then true
    when v.category::text = 'video_invites' then true
    when v.country = p_country then v.reach in ('country', 'abroad') or p_city is null or public.same_area(v.area, p_city)
    else v.reach = 'abroad'
  end;
$$;
revoke execute on function public.vendor_serves(public.vendors, text, text) from public, anon, authenticated;

-- Can this vendor send what they make to a couple abroad?
create or replace function public.vendor_ships(v public.vendors) returns boolean
language sql immutable as $$
  select v.ships_abroad and v.category::text in ('cards', 'bridal_wear', 'groom_wear', 'jewellery', 'gifts');
$$;
revoke execute on function public.vendor_ships(public.vendors) from public, anon, authenticated;

-- "From …" in the vendor's own currency, now with pieces (one per family).
create or replace function public.vendor_from_amount(p_vendor uuid, p_guests int)
returns int language sql stable set search_path = public as $$
  select coalesce(
    (select min(case p.unit when 'plate' then p.price * p_guests
                            when 'piece' then p.price * greatest(1, ceil(coalesce(p_guests, 0) / 3.0)::int)
                            else p.price end)
       from public.vendor_packages p where p.vendor_id = p_vendor),
    (select case
              when v.category in ('venue', 'catering') and p0.unit = 'plate' then p0.amount * p_guests
              when v.category = 'photo' and p0.unit = 'day' then p0.amount * 2
              when v.category = 'makeup' and p1.unit = 'person' then p0.amount + p1.amount * 4
              when p0.unit = 'piece' then p0.amount * greatest(1, ceil(coalesce(p_guests, 0) / 3.0)::int)
              else p0.amount
            end
       from public.vendors v
       cross join lateral (select amount, unit from public.vendor_prices where vendor_id = v.id order by sort, id limit 1) p0
       left join lateral (select amount, unit from public.vendor_prices where vendor_id = v.id order by sort, id offset 1 limit 1) p1 on true
      where v.id = p_vendor),
    0);
$$;

-- The words people type for the new categories too.
create or replace function public.category_from_word(w text) returns public.category
language sql immutable as $$
  select case
    when w ~ '^(venue|venues|hall|halls|palace|banquet|party|lawn|resort|hotel)$' then 'venue'
    when w ~ '^(photo|photos|photographer|photographers|photography|video|videographer|film|films|camera|cinematic)$' then 'photo'
    when w ~ '^(makeup|make-up|beauty|bridal|parlour|parlor|salon|hair)$' then 'makeup'
    when w ~ '^(mehendi|mehndi|henna|mehandi)$' then 'mehendi'
    when w ~ '^(catering|caterer|caterers|food|bhoj|feast|khana)$' then 'catering'
    when w ~ '^(decor|decoration|decorations|decorator)$' then 'decor'
    when w ~ '^(pandit|pundit|priest|purohit|puja)$' then 'pandit'
    when w ~ '^(band|baja|panche|naumati|dhime)$' then 'band'
    when w ~ '^(planner|planners|coordinator|organiser|organizer)$' then 'planner'
    when w ~ '^(astrologer|jyotish|kundali|chinna|saait|lagan)$' then 'astrologer'
    when w ~ '^(mandap|tent|tents|pandal|canopy)$' then 'mandap'
    when w ~ '^(flowers|florist|garland|garlands|mala|phool)$' then 'flowers'
    when w ~ '^(lehenga|saree|sari|gown|dress|choli|bridalwear)$' then 'bridal_wear'
    when w ~ '^(daura|suruwal|suit|suits|sherwani|tuxedo|topi|dhaka)$' then 'groom_wear'
    when w ~ '^(jewellery|jewelry|gold|tilahari|pote|ring|rings|necklace)$' then 'jewellery'
    when w ~ '^(card|cards|invitation|invitations|nimto|printing|print|printer)$' then 'cards'
    when w ~ '^(invite|invites|e-card|ecard|evite)$' then 'video_invites'
    when w ~ '^(gift|gifts|koseli|favours|favors|hamper|hampers)$' then 'gifts'
    when w ~ '^(dj|djs|sound|speakers|lights|lighting)$' then 'dj'
    when w ~ '^(singer|singers|live|dohori|ghazal|music|musicians)$' then 'singers'
    when w ~ '^(choreographer|choreography|sangeet|dance|dancers)$' then 'choreography'
    when w ~ '^(emcee|mc|host|anchor|presenter)$' then 'emcee'
    when w ~ '^(cake|cakes|mithai|sweets|dessert|desserts|sel)$' then 'sweets'
    when w ~ '^(booth|photobooth)$' then 'photo_booth'
    when w ~ '^(car|cars|doli|horse|transport|limo|bus)$' then 'transport'
    when w ~ '^(stay|stays|hotel-rooms|rooms|homestay|accommodation)$' then 'stays'
    when w ~ '^(reels|reel|tiktok|creator|content)$' then 'reels'
  end::public.category;
$$;

-- ============================================================================================
-- Couples: where they live, and their celebrations
-- ============================================================================================

alter table public.weddings add column if not exists plan text not null default 'nepal';
alter table public.weddings add column if not exists lives_country text;
alter table public.weddings add column if not exists lives_city text;
alter table public.weddings drop constraint if exists weddings_plan_check;
alter table public.weddings add constraint weddings_plan_check check (plan in ('nepal', 'abroad', 'both'));
alter table public.weddings drop constraint if exists weddings_lives_country_check;
alter table public.weddings add constraint weddings_lives_country_check check (lives_country is null or lives_country ~ '^[A-Z]{2}$');

-- One row per celebration. A Nepal wedding on the pandit's lagan dates has no date of its own
-- (date_bs is null; its dates are lagan_dates). Anything else has one date, kept as a BS key
-- like every other date here, with the AD date beside it.
create table if not exists public.celebrations (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  kind text not null default 'wedding'
    check (kind in ('wedding', 'engagement', 'mehendi', 'haldi', 'sangeet', 'reception', 'party')),
  country text not null default 'NP' check (country ~ '^[A-Z]{2}$'),
  city text not null,
  date_bs text check (date_bs ~ '^\d{4}-\d{2}-\d{2}$'),
  date_ad date,
  guests int check (guests between 1 and 5000),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  check ((date_bs is null) = (date_ad is null))
);
create index if not exists celebrations_wedding on public.celebrations (wedding_id, sort);
alter table public.celebrations enable row level security;
drop policy if exists "celebrations" on public.celebrations;
create policy "celebrations" on public.celebrations for all
  using (public.is_wedding_member(wedding_id)) with check (public.is_wedding_member(wedding_id));

-- A request belongs to a celebration, so the vendor knows which one, and where.
alter table public.requests add column if not exists celebration_id uuid references public.celebrations (id) on delete set null;

-- A request is about one of the couple's own dates: a lagan date, or a celebration's date.
create or replace function public.requests_before_insert() returns trigger
language plpgsql set search_path = public as $$
declare c public.celebrations;
begin
  if current_user in ('anon', 'authenticated') then
    new.status := 'waiting';
    new.quote := null;
    new.quote_amount := null;
    new.hold_until := null;
    new.visit_at := null;
  end if;

  if new.celebration_id is not null then
    select * into c from public.celebrations where id = new.celebration_id and wedding_id = new.wedding_id;
    if c.id is null then
      raise exception 'That celebration isn''t part of your wedding' using errcode = '22023';
    end if;
    if c.date_bs is not null and c.date_bs <> new.date_bs then
      raise exception 'Ask about the date of that celebration' using errcode = '22023';
    end if;
    if c.date_bs is null and not exists (select 1 from public.lagan_dates where wedding_id = new.wedding_id and date_bs = new.date_bs) then
      raise exception 'Ask about one of your own lagan dates' using errcode = '22023';
    end if;
  else
    select id into new.celebration_id from public.celebrations
     where wedding_id = new.wedding_id and date_bs = new.date_bs order by sort limit 1;
    if new.celebration_id is null then
      if not exists (select 1 from public.lagan_dates where wedding_id = new.wedding_id and date_bs = new.date_bs) then
        raise exception 'Ask about one of your own lagan dates' using errcode = '22023';
      end if;
      select id into new.celebration_id from public.celebrations
       where wedding_id = new.wedding_id and date_bs is null order by sort limit 1;
    end if;
  end if;

  if not exists (select 1 from public.vendors where id = new.vendor_id and published) then
    raise exception 'That vendor isn''t taking requests yet' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists requests_before_insert on public.requests;
create trigger requests_before_insert before insert on public.requests
  for each row execute function public.requests_before_insert();

-- The vendor's calendar follows their requests (as before), now with a celebration's AD date.
create or replace function public.requests_sync_calendar() returns trigger
language plpgsql security definer set search_path = public as $$
declare ad date;
begin
  if new.status is not distinct from old.status then return new; end if;
  select coalesce(
    (select date_ad from public.lagan_dates where wedding_id = new.wedding_id and date_bs = new.date_bs),
    (select date_ad from public.celebrations where wedding_id = new.wedding_id and date_bs = new.date_bs limit 1),
    (select date_ad from public.saait where date_bs = new.date_bs)
  ) into ad;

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

-- A saved mala remembers which money its total is in.
alter table public.malas add column if not exists currency text not null default 'NPR';
alter table public.malas add column if not exists celebration_id uuid references public.celebrations (id) on delete set null;

-- ============================================================================================
-- Search, by place
-- ============================================================================================

drop function if exists public.search_vendors(text, public.category, text[], int, text, int);
drop function if exists public.search_vendors(text, public.category, text[], int, text, int, text, text, boolean);
create or replace function public.search_vendors(
  p_query text default '',
  p_category public.category default null,
  p_dates text[] default '{}',
  p_guests int default 300,
  p_area text default null,
  p_limit int default 50,
  p_country text default null,   -- the celebration's country; with p_city, who serves that place
  p_city text default null,
  p_ships boolean default false  -- also vendors who ship there (cards, clothes, jewellery, gifts)
) returns table (
  id uuid, slug text, name text, category public.category, area text, place text, kind text,
  capacity int, verified_in text, film text, reply_minutes int,
  from_amount int, free_dates text[], free_count int, cover_path text,
  country text, currency text, reach text, ships_abroad boolean, languages text[]
)
language plpgsql stable security definer set search_path = public as $$
declare
  words text[];
  cat public.category := p_category;
  terms text[] := '{}';
  w text;
  q tsquery;
begin
  words := regexp_split_to_array(lower(regexp_replace(coalesce(p_query, ''), '[^[:alnum:][:space:]-]', ' ', 'g')), '\s+');
  foreach w in array words loop
    continue when w = '';
    if public.category_from_word(w) is not null then
      cat := coalesce(cat, public.category_from_word(w));
      if public.word_describes(w) then terms := terms || (regexp_replace(w, '[^[:alnum:]]', '', 'g') || ':*'); end if;
    elsif w !~ '^(in|for|near|a|an|the|and|with|on|free|wedding|weddings|nepal|nepali|my|our|me)$' then
      terms := terms || (regexp_replace(w, '[^[:alnum:]]', '', 'g') || ':*');
    end if;
  end loop;
  terms := array_remove(terms, ':*');
  if cardinality(terms) > 0 then q := to_tsquery('simple', array_to_string(terms, ' & ')); end if;

  return query
  select v.id, v.slug, v.name, v.category, v.area, v.place, v.kind, v.capacity, v.verified_in, v.film, v.reply_minutes,
         public.vendor_from_amount(v.id, coalesce(p_guests, 300)) as from_amount,
         coalesce(array(select d from unnest(p_dates) d where public.vendor_free_on(v.id, d) order by d), '{}') as free_dates,
         coalesce((select count(*)::int from unnest(p_dates) d where public.vendor_free_on(v.id, d)), 0) as free_count,
         (select ph.storage_path from public.vendor_photos ph where ph.vendor_id = v.id order by ph.sort limit 1) as cover_path,
         v.country, v.currency, v.reach, v.ships_abroad, v.languages
    from public.vendors v
   where v.published
     and (cat is null or v.category = cat)
     and (q is null or v.search @@ q)
     and (p_country is not null or p_area is null or v.area = p_area)
     and (p_country is null or public.vendor_serves(v, p_country, coalesce(p_city, p_area))
          or (p_ships and v.country <> p_country and public.vendor_ships(v)))
     and (p_guests is null or v.capacity is null or v.capacity >= p_guests)
   order by free_count desc, public.to_npr(public.vendor_from_amount(v.id, coalesce(p_guests, 300)), v.currency) asc, v.name
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
grant execute on function public.search_vendors(text, public.category, text[], int, text, int, text, text, boolean) to anon, authenticated;

-- ============================================================================================
-- Mala, one celebration at a time
-- ============================================================================================
-- As before, plus: vendors who serve the celebration's place, its guest count, and each
-- vendor's currency with its rate, so the function can add a mixed team up in one money.
-- With no needs chosen, Mala plans the eight essentials, not all 27 kinds.

drop function if exists public.mala_candidates(uuid, text, int);
drop function if exists public.mala_candidates(uuid, text, int, uuid);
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
       and (v.capacity is null or v.capacity >= guests)
       and public.vendor_serves(v, place_country, place_city)
       and public.vendor_free_on(v.id, p_date_bs)
  ),
  ranked as (
    select *, row_number() over (partition by category order by from_amount * npr_rate, name) as rn
      from open_vendors
  )
  select coalesce(jsonb_agg(to_jsonb(x) order by x.category, x.from_amount), '[]'::jsonb) into result
  from (
    select r.id, r.name, r.category, r.area, r.kind, r.capacity, r.from_amount, r.currency, r.npr_rate,
           r.country, r.reach,
           left(coalesce(r.about, ''), 160) as about,
           coalesce((select jsonb_agg(jsonb_build_object(
                       'id', p.id, 'name', p.name, 'price', p.price, 'unit', p.unit,
                       'popular', p.popular, 'includes', p.includes) order by p.sort)
                       from public.vendor_packages p where p.vendor_id = r.id), '[]'::jsonb) as packages,
           coalesce((select jsonb_agg(jsonb_build_object(
                       'label', pr.label, 'amount', pr.amount, 'unit', pr.unit) order by pr.sort)
                       from public.vendor_prices pr where pr.vendor_id = r.id), '[]'::jsonb) as prices
      from ranked r
     where r.rn <= greatest(p_per_category, 1)
  ) x;

  return result;
end $$;
revoke all on function public.mala_candidates(uuid, text, int, uuid) from public, anon;
grant execute on function public.mala_candidates(uuid, text, int, uuid) to authenticated;

-- ============================================================================================
-- The vendor's side of a request: which celebration, and where
-- ============================================================================================

drop function if exists public.my_requests();
create or replace function public.my_requests()
returns table (
  id uuid, vendor_id uuid, date_bs text, guests int, status public.request_status, source text,
  package_id uuid, quote jsonb, quote_amount int, hold_until timestamptz, visit_at timestamptz,
  created_at timestamptz, updated_at timestamptz,
  bride_name text, groom_name text, planner_role text, city text, abroad boolean, lives_in text, budget text,
  plan text, lives_city text, celebration_kind text, celebration_country text, celebration_city text
)
language sql stable security definer set search_path = public as $$
  select r.id, r.vendor_id, r.date_bs, r.guests, r.status, r.source, r.package_id, r.quote, r.quote_amount,
         r.hold_until, r.visit_at, r.created_at, r.updated_at,
         w.bride_name, w.groom_name, w.planner_role, w.city, w.abroad, w.lives_in, w.budget,
         w.plan, w.lives_city, c.kind, c.country, c.city
    from public.requests r
    join public.weddings w on w.id = r.wedding_id
    join public.vendors v on v.id = r.vendor_id
    left join public.celebrations c on c.id = r.celebration_id
   where v.owner_id = auth.uid()
   order by r.updated_at desc;
$$;
revoke execute on function public.my_requests() from public, anon;
grant execute on function public.my_requests() to authenticated;
