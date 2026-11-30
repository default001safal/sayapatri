-- SAMPLE vendors for the ceremonies a wedding catalogue missed: a jyotishi, a flower shop that
-- sells the puja samagri, and a pandit who works pasni, bratabandha, griha pravesh and shraddha.
--
-- Without these a shraddha reaches two vendors and the Astrologer and Flowers tiles lead nowhere.
-- They are sample listings, the same as the other seeded ones, and the health check counts them.
--
-- Paste into the Supabase SQL editor. Safe to run twice: each one is skipped if its slug is there.

do $sample$
begin
  if exists (select 1 from public.vendors where slug = 'ganesh-jyotish') then return; end if;
  with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes, country, currency, reach, ships_abroad, languages)
    values ('ganesh-jyotish', 'Ganesh jyotish kendra', 'astrologer', 'Kathmandu', null, null, null, 'Saait and china from the patro, read in person or over the phone. Pasni, bratabandha, griha pravesh, vivah and shraddha tithi.', null, 'Mangsir 2083', true, 120, 'NP', 'NPR', 'local', false, array['ne']::text[]) returning id)
  , p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Saait for one ceremony', 2500, null, 0), ((select id from v), 'China reading, with the printout', 4000, null, 1))
  insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-11', '2027-02-23', 'free'), ((select id from v), '2083-11-16', '2027-02-28', 'free'), ((select id from v), '2083-11-20', '2027-03-04', 'free');
end $sample$;

do $sample$
begin
  if exists (select 1 from public.vendors where slug = 'sayapatri-phool') then return; end if;
  with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes, country, currency, reach, ships_abroad, languages)
    values ('sayapatri-phool', 'Sayapatri phool pasal', 'flowers', 'Kathmandu', null, null, null, 'Marigold and makhamali by the mala, and the puja samagri with it. Delivered the morning of, anywhere in the valley.', null, 'Mangsir 2083', true, 120, 'NP', 'NPR', 'local', false, array['ne']::text[]) returning id)
  , p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Sayapatri mala, each', 350, null, 0), ((select id from v), 'Puja samagri, full set', 2200, null, 1), ((select id from v), 'Gate and doorway flowers', 7500, null, 2))
  insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-11', '2027-02-23', 'free'), ((select id from v), '2083-11-16', '2027-02-28', 'free'), ((select id from v), '2083-11-20', '2027-03-04', 'free');
end $sample$;

do $sample$
begin
  if exists (select 1 from public.vendors where slug = 'pandit-ramesh') then return; end if;
  with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes, country, currency, reach, ships_abroad, languages)
    values ('pandit-ramesh', 'Pandit Ramesh Sharma', 'pandit', 'Lalitpur', null, null, null, 'Thirty years of pasni, bratabandha, griha pravesh and shraddha. Brings his own samagri list, and explains each step as it goes.', null, 'Mangsir 2083', true, 120, 'NP', 'NPR', 'local', false, array['ne']::text[]) returning id)
  , p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Pasni or bratabandha', 7000, null, 0), ((select id from v), 'Griha pravesh with havan', 11000, null, 1), ((select id from v), 'Shraddha', 5500, null, 2))
  insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-11', '2027-02-23', 'free'), ((select id from v), '2083-11-16', '2027-02-28', 'free'), ((select id from v), '2083-11-20', '2027-03-04', 'free');
end $sample$;

