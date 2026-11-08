-- SAMPLE vendors for development, generated from apps/couple/src/data/vendors.ts. Not for production.

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('garden-lawn', 'Garden lawn banquet', 'venue', 'Lalitpur', 'Jhamsikhel, Lalitpur', 'Garden', 600, 'A walled garden lawn with a covered hall. Mandap setups, a bridal room and parking for 80 cars. Catering is included in the per-plate price.', null, 'Kartik 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per plate', 1800, 'plate', 0), ((select id from v), 'Hall + lawn booking', 150000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'booked'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('candid-cinematic', 'Candid & cinematic studio', 'photo', 'Kathmandu', null, null, null, null, '0:48', 'Ashwin 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per day', 60000, 'day', 0), ((select id from v), 'Full wedding, 3 days', 165000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'booked');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('bridal-makeup', 'Rupa bridal studio', 'makeup', 'Kathmandu', null, null, null, null, null, 'Kartik 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Bridal look', 29000, null, 0), ((select id from v), 'Family, per person', 4000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('henna-studio', 'Henna studio', 'mehendi', 'Kathmandu', null, null, null, null, null, 'Kartik 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Bride and family', 15000, null, 0), ((select id from v), 'Guests, per hand', 800, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('mandap-floral', 'Mandap floral decor', 'decor', 'Lalitpur', null, null, null, null, null, 'Bhadra 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Simple mandap + stage', 180000, null, 0), ((select id from v), 'Venue florals', 60000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'pending'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('panche-baja', 'Shree panche baja', 'band', 'Bhaktapur', null, null, null, null, null, 'Kartik 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Janti procession', 35000, null, 0), ((select id from v), 'Janti + ceremony', 50000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'pending');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('riverside-palace', 'Riverside party palace', 'venue', 'Kathmandu', 'Sinamangal, Kathmandu', 'Party palace', 900, null, null, 'Ashwin 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per plate', 1500, 'plate', 0), ((select id from v), 'Hall booking', 120000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('frames-sujan', 'Frames by Sujan', 'photo', 'Lalitpur', null, null, null, null, null, 'Kartik 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per day', 47500, 'day', 0), ((select id from v), 'Full wedding, 3 days', 130000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'booked'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('himal-films', 'Himal wedding films', 'photo', 'Kathmandu', null, null, null, null, '1:12', 'Bhadra 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per day', 72000, 'day', 0), ((select id from v), 'Same-day edit', 25000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('patan-light', 'Patan light studio', 'photo', 'Lalitpur', null, null, null, null, null, 'Ashwin 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per day', 38000, 'day', 0))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'pending'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('glow-bridal', 'Glow bridal lounge', 'makeup', 'Lalitpur', null, null, null, null, null, 'Bhadra 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Bridal look', 24000, null, 0), ((select id from v), 'Family, per person', 3500, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'booked');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('phool-decor', 'Phool decor house', 'decor', 'Kathmandu', null, null, null, null, null, 'Kartik 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Simple mandap + stage', 120000, null, 0), ((select id from v), 'Venue florals', 45000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('newari-feast', 'Newari feast caterers', 'catering', 'Bhaktapur', null, null, null, null, null, 'Bhadra 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per plate', 1200, 'plate', 0), ((select id from v), 'Live counter', 30000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'booked');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('vedic-pandit', 'Vedic pandit services', 'pandit', 'Kathmandu', null, null, null, null, null, 'Kartik 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Full vivah ceremony', 21000, null, 0), ((select id from v), 'Swayambar + tika', 9000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('lakeside-resort', 'Lakeside resort', 'venue', 'Pokhara', 'Lakeside, Pokhara', 'Resort', 300, null, null, 'Ashwin 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per plate', 2200, 'plate', 0), ((select id from v), 'Lawn booking', 200000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('heritage-courtyard', 'Heritage courtyard', 'venue', 'Bhaktapur', 'Durbar Square, Bhaktapur', 'Heritage', 400, 'A restored Newari courtyard with carved windows, a pagoda roof and a stage for panche baja. Newari feast caterers on request.', null, 'Kartik 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per plate', 2000, 'plate', 0), ((select id from v), 'Courtyard booking', 180000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'free'), ((select id from v), '2083-11-14', '2027-02-26', 'booked'), ((select id from v), '2083-11-21', '2027-03-05', 'free');

with v as (insert into public.vendors (slug, name, category, area, place, kind, capacity, about, film, verified_in, published, reply_minutes)
  values ('annapurna-hall', 'Hotel Annapurna hall', 'venue', 'Kathmandu', 'Durbar Marg, Kathmandu', 'Hotel', 700, null, null, 'Ashwin 2083', true, 120) returning id)
, p as (insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values ((select id from v), 'Per plate', 2600, 'plate', 0), ((select id from v), 'Ballroom booking', 250000, null, 1))
insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ((select id from v), '2083-11-09', '2027-02-21', 'booked'), ((select id from v), '2083-11-14', '2027-02-26', 'free'), ((select id from v), '2083-11-21', '2027-03-05', 'booked');
