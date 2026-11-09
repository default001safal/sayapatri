-- The vendor's side of a request. A wedding is private to its couple, but a vendor answering a
-- request needs to know who is asking: first names, which side, where they live, the city,
-- their budget band and guest count. Never their phone number, and only for requests sent to a
-- vendor the caller owns.

drop function if exists public.my_requests();
create or replace function public.my_requests()
returns table (
  id uuid, vendor_id uuid, date_bs text, guests int, status public.request_status, source text,
  package_id uuid, quote jsonb, quote_amount int, hold_until timestamptz, visit_at timestamptz,
  created_at timestamptz, updated_at timestamptz,
  bride_name text, groom_name text, planner_role text, city text, abroad boolean, lives_in text, budget text
)
language sql stable security definer set search_path = public as $$
  select r.id, r.vendor_id, r.date_bs, r.guests, r.status, r.source, r.package_id, r.quote, r.quote_amount,
         r.hold_until, r.visit_at, r.created_at, r.updated_at,
         w.bride_name, w.groom_name, w.planner_role, w.city, w.abroad, w.lives_in, w.budget
    from public.requests r
    join public.weddings w on w.id = r.wedding_id
    join public.vendors v on v.id = r.vendor_id
   where v.owner_id = auth.uid()
   order by r.updated_at desc;
$$;
revoke execute on function public.my_requests() from public, anon;
grant execute on function public.my_requests() to authenticated;

-- ---------- Only review publishes a vendor ----------
-- The owner's update policy allowed every column, so a vendor could set published = true, or
-- stamp their own verified_in, and skip review entirely. Now they can edit their listing, and
-- only the review (review_vendor, approval) can put it live or give it a badge.
revoke update on public.vendors from anon, authenticated;
grant update (slug, name, category, area, place, kind, capacity, about, film, reply_minutes) on public.vendors to authenticated;

create or replace function public.vendors_before_insert() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.published := false;
    new.verified_in := null;
  end if;
  return new;
end $$;
drop trigger if exists vendors_before_insert on public.vendors;
create trigger vendors_before_insert before insert on public.vendors
  for each row execute function public.vendors_before_insert();

-- ---------- A note on a price ----------
-- The vendor app lets a price carry a short note ("Free with 250+ guests"); keep it.
alter table public.vendor_prices add column if not exists note text check (char_length(note) <= 120);

-- ---------- Fixing what the review asked for ----------
-- A vendor asked for more could not save their changes: the update had to leave the row in
-- draft or submitted. Let them edit it as it stands; approval is still the review's alone.
drop policy if exists "vendor edits until approved" on public.vendor_verifications;
create policy "vendor edits until approved" on public.vendor_verifications for update
  using (public.is_vendor_owner(vendor_id) and status in ('draft', 'submitted', 'needs_more'))
  with check (public.is_vendor_owner(vendor_id) and status in ('draft', 'submitted', 'needs_more'));
