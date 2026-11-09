-- Mala, the AI planner, runs as an edge function. The model never sees the database and never
-- invents a vendor: this migration gives it a grounded candidate list, somewhere to save the
-- mala it strings, and a log that doubles as the per-couple rate limit.

-- ---------- What a saved mala keeps ----------
-- Prices change, so a mala freezes what it quoted: the priced lines and the total as they were.
alter table public.malas add column if not exists reply text;          -- what Mala said
alter table public.malas add column if not exists total int;           -- rupees, at the time
alter table public.malas add column if not exists items jsonb not null default '[]';
-- [{ "category": "venue", "vendor_id": "…", "vendor_name": "…", "package_id": "…",
--    "package_name": "Classic", "amount": 540000, "detail": "300 guests × Rs 1,800" }]

-- ---------- Is a vendor open on a date? ----------
-- Free unless they've said otherwise: a vendor who has never touched a date can still take it.
-- 'pending' counts as taken — it's someone else's hold, not ours to promise.
create or replace function public.vendor_free_on(p_vendor uuid, p_date_bs text)
returns boolean language sql stable set search_path = public as $$
  select not exists (
    select 1 from public.vendor_availability a
    where a.vendor_id = p_vendor and a.date_bs = p_date_bs and a.status in ('booked', 'pending')
  );
$$;

-- ---------- The candidates Mala may choose from ----------
-- Published, verified vendors in the couple's categories who are open on the date and big enough
-- for the guest count, cheapest first, a few per category. This is the only vendor data the model
-- ever sees, and every id it returns is checked back against this list.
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

revoke all on function public.mala_candidates(uuid, text, int) from public;
grant execute on function public.mala_candidates(uuid, text, int) to authenticated;

-- ---------- Every run, logged ----------
-- What it cost, how long it took, and whether the model or the fallback answered. Also the
-- rate limit: a couple gets so many runs a day.
create table if not exists public.mala_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  wedding_id uuid references public.weddings (id) on delete set null,
  mala_id uuid references public.malas (id) on delete set null,
  prompt text,
  model text,
  source text not null default 'model' check (source in ('model', 'fallback')),
  ok boolean not null default true,
  error text,
  prompt_tokens int,
  completion_tokens int,
  latency_ms int,
  created_at timestamptz not null default now()
);
create index if not exists mala_runs_user_day on public.mala_runs (user_id, created_at desc);

alter table public.mala_runs enable row level security;
-- The couple may read their own runs (the app shows nothing yet; this is for support).
-- Only the function, with the service role, writes them.
create policy "own runs" on public.mala_runs for select using (user_id = auth.uid());

-- Runs in the last 24 hours, for the cap.
create or replace function public.mala_runs_today(p_user uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.mala_runs
   where user_id = p_user and created_at > now() - interval '24 hours';
$$;
