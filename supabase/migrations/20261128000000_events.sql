-- Sayapatri plans every ceremony, not just weddings.
--
-- A "wedding" row becomes an EVENT: it keeps its name and its id, so nothing already saved moves
-- or breaks, and gains the kind of ceremony it is, what it's called, and who it's for. Everything
-- already tied to a wedding_id — dates, shortlist, requests, malas, members, chat, votes — is
-- per-event from here with no further work.
--
-- Vendors say which ceremonies they work. Until one says, their category answers for them, so a
-- mandap maker never turns up for a shraddha.
--
-- Paste this whole file into the Supabase SQL editor. Safe to run twice.

-- ---------- The kinds ----------

do $$ begin
  create type public.event_kind as enum ('pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'other');
exception when duplicate_object then null; end $$;

alter table public.weddings
  add column if not exists kind public.event_kind not null default 'wedding',
  -- What the family calls it: "Aarav's bratabandha". Left empty, the app writes one from the names.
  add column if not exists title text,
  -- Whose ceremony it is, when it isn't a wedding: the boy, the baby, the family, the departed.
  add column if not exists subject_name text;

comment on column public.weddings.kind is 'Which ceremony this plan is for. Weddings keep lagan dates; the rest have a saait.';

-- Several plans per person is the point now (a wedding and a bratabandha in one season), so the
-- app asks for them in a stable order.
create index if not exists weddings_owner_created_idx on public.weddings (owner_id, created_at);

-- ---------- Who turns up at what ----------

alter table public.vendors
  add column if not exists events public.event_kind[] not null default '{}';

comment on column public.vendors.events is 'The ceremonies this vendor works. Empty means "whatever my category usually does".';

-- vendors has column-level grants (see launch_prep), so a new column is unreadable until it gets
-- one of its own. Without this the couple app silently falls back to category defaults and a
-- vendor's own answer is ignored.
grant select (events) on public.vendors to anon, authenticated;

-- Seed from the category, once, for vendors who haven't said. Re-running leaves edits alone.
update public.vendors v set events = d.kinds::public.event_kind[]
from (
  select c.category, c.kinds from (values
    ('venue'::public.category,         array['pasni','bratabandha','wedding','housewarming','birthday','puja','other']),
    ('photo',         array['pasni','bratabandha','wedding','housewarming','birthday','other']),
    ('makeup',        array['pasni','bratabandha','wedding','birthday','other']),
    ('mehendi',       array['wedding','other']),
    ('catering',      array['pasni','bratabandha','wedding','housewarming','birthday','puja','rites','other']),
    ('decor',         array['pasni','bratabandha','wedding','housewarming','birthday','other']),
    ('pandit',        array['pasni','bratabandha','wedding','housewarming','puja','rites','other']),
    ('band',          array['pasni','bratabandha','wedding','housewarming','other']),
    ('planner',       array['wedding','birthday','other']),
    ('astrologer',    array['pasni','bratabandha','wedding','housewarming','birthday','puja','rites','other']),
    ('mandap',        array['wedding']),
    ('flowers',       array['pasni','bratabandha','wedding','housewarming','birthday','puja','rites','other']),
    ('bridal_wear',   array['wedding']),
    ('groom_wear',    array['wedding']),
    ('jewellery',     array['wedding']),
    ('cards',         array['pasni','bratabandha','wedding','housewarming','birthday','other']),
    ('video_invites', array['pasni','bratabandha','wedding','birthday','other']),
    ('gifts',         array['pasni','bratabandha','wedding','housewarming','birthday','other']),
    ('dj',            array['wedding','birthday','other']),
    ('singers',       array['wedding','birthday','other']),
    ('choreography',  array['wedding','other']),
    ('emcee',         array['wedding','birthday','other']),
    ('sweets',        array['pasni','bratabandha','wedding','housewarming','birthday','puja','other']),
    ('photo_booth',   array['wedding','birthday','other']),
    ('transport',     array['wedding','other']),
    ('stays',         array['wedding','other']),
    ('reels',         array['wedding','birthday','other'])
  ) as c(category, kinds)
) d
where v.category = d.category and cardinality(v.events) = 0;

-- A new vendor gets its category's list unless it brought its own.
create or replace function public.vendors_default_events() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if cardinality(coalesce(new.events, '{}')) = 0 then
    new.events := case new.category
      when 'venue' then array['pasni','bratabandha','wedding','housewarming','birthday','puja','other']::public.event_kind[]
      when 'photo' then array['pasni','bratabandha','wedding','housewarming','birthday','other']::public.event_kind[]
      when 'makeup' then array['pasni','bratabandha','wedding','birthday','other']::public.event_kind[]
      when 'mehendi' then array['wedding','other']::public.event_kind[]
      when 'catering' then array['pasni','bratabandha','wedding','housewarming','birthday','puja','rites','other']::public.event_kind[]
      when 'decor' then array['pasni','bratabandha','wedding','housewarming','birthday','other']::public.event_kind[]
      when 'pandit' then array['pasni','bratabandha','wedding','housewarming','puja','rites','other']::public.event_kind[]
      when 'band' then array['pasni','bratabandha','wedding','housewarming','other']::public.event_kind[]
      when 'planner' then array['wedding','birthday','other']::public.event_kind[]
      when 'astrologer' then array['pasni','bratabandha','wedding','housewarming','birthday','puja','rites','other']::public.event_kind[]
      when 'mandap' then array['wedding']::public.event_kind[]
      when 'flowers' then array['pasni','bratabandha','wedding','housewarming','birthday','puja','rites','other']::public.event_kind[]
      when 'bridal_wear' then array['wedding']::public.event_kind[]
      when 'groom_wear' then array['wedding']::public.event_kind[]
      when 'jewellery' then array['wedding']::public.event_kind[]
      when 'cards' then array['pasni','bratabandha','wedding','housewarming','birthday','other']::public.event_kind[]
      when 'video_invites' then array['pasni','bratabandha','wedding','birthday','other']::public.event_kind[]
      when 'gifts' then array['pasni','bratabandha','wedding','housewarming','birthday','other']::public.event_kind[]
      when 'dj' then array['wedding','birthday','other']::public.event_kind[]
      when 'singers' then array['wedding','birthday','other']::public.event_kind[]
      when 'choreography' then array['wedding','other']::public.event_kind[]
      when 'emcee' then array['wedding','birthday','other']::public.event_kind[]
      when 'sweets' then array['pasni','bratabandha','wedding','housewarming','birthday','puja','other']::public.event_kind[]
      when 'photo_booth' then array['wedding','birthday','other']::public.event_kind[]
      when 'transport' then array['wedding','other']::public.event_kind[]
      when 'stays' then array['wedding','other']::public.event_kind[]
      when 'reels' then array['wedding','birthday','other']::public.event_kind[]
      else enum_range(null::public.event_kind)
    end;
  end if;
  return new;
end $$;

drop trigger if exists vendors_default_events on public.vendors;
create trigger vendors_default_events before insert on public.vendors
  for each row execute function public.vendors_default_events();

-- ---------- What the family calls the plan ----------

-- Saves the app writing the same sentence in three places.
create or replace function public.event_title(w public.weddings) returns text
language sql immutable as $$
  select coalesce(
    nullif(btrim(coalesce(w.title, '')), ''),
    case w.kind
      when 'wedding' then
        coalesce(nullif(btrim(concat_ws(' & ', nullif(btrim(coalesce(w.bride_name, '')), ''), nullif(btrim(coalesce(w.groom_name, '')), ''))), '') || '’s wedding', 'The wedding')
      when 'housewarming' then coalesce('The ' || nullif(btrim(coalesce(w.subject_name, '')), '') || ' housewarming', 'The housewarming')
      when 'puja' then coalesce(nullif(btrim(coalesce(w.subject_name, '')), '') || ' puja', 'The puja')
      when 'rites' then coalesce(nullif(btrim(coalesce(w.subject_name, '')), '') || '’s shraddha', 'The shraddha')
      when 'other' then coalesce(nullif(btrim(coalesce(w.subject_name, '')), ''), 'The ceremony')
      else coalesce(nullif(btrim(coalesce(w.subject_name, '')), '') || '’s ' || replace(w.kind::text, '_', ' '), 'The ' || replace(w.kind::text, '_', ' '))
    end);
$$;

revoke all on function public.event_title(public.weddings) from public, anon;
grant execute on function public.event_title(public.weddings) to authenticated;

-- ---------- Mala plans the ceremony in front of it ----------

-- The same function as the mala migration, with one extra condition: a candidate has to work
-- this kind of ceremony. Everything it returns, and the order it ranks in, is unchanged.
create or replace function public.mala_candidates(
  p_wedding uuid,
  p_date_bs text,
  p_per_category int default 6
) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  w public.weddings;
  result jsonb;
begin
  select * into w from public.weddings where id = p_wedding;
  if w is null or not public.is_wedding_member(p_wedding) then
    raise exception 'Not your wedding' using errcode = '42501';
  end if;

  with wanted as (
    select unnest(case when cardinality(w.needs) > 0 then w.needs
                       else enum_range(null::public.category) end) as category
  ),
  open_vendors as (
    select v.*,
           -- "From Rs …" for this guest count: the cheapest package, else the cheapest listed price.
           coalesce(
             (select min(case when p.unit = 'plate' then p.price * w.guests else p.price end)
                from public.vendor_packages p where p.vendor_id = v.id),
             (select min(case when pr.unit = 'plate' then pr.amount * w.guests
                              when pr.unit = 'person' then pr.amount * 5
                              else pr.amount end)
                from public.vendor_prices pr where pr.vendor_id = v.id),
             0
           ) as from_amount
      from public.vendors v
      join wanted on wanted.category = v.category
     where v.published
       and (v.capacity is null or v.capacity >= w.guests)
       -- The ceremony decides who is even a candidate: no mandap at a shraddha, no DJ at a puja.
       and (cardinality(coalesce(v.events, '{}')) = 0 or w.kind = any (v.events))
       and public.vendor_free_on(v.id, p_date_bs)
  ),
  ranked as (
    select *, row_number() over (partition by category order by from_amount, name) as rn
      from open_vendors
  )
  select coalesce(jsonb_agg(to_jsonb(c) order by c.category, c.from_amount), '[]'::jsonb) into result
  from (
    select r.id, r.name, r.category, r.area, r.kind, r.capacity, r.from_amount,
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
  ) c;

  return result;
end $$;

revoke all on function public.mala_candidates(uuid, text, int) from public, anon;
grant execute on function public.mala_candidates(uuid, text, int) to authenticated;
