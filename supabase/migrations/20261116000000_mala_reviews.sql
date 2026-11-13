-- Mala knows what couples thought: candidates carry their rating and review count, and the two
-- best reviewed vendors in each kind of work are always on her list, not only the cheapest.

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
