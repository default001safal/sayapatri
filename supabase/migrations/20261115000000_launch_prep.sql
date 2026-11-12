-- Getting ready for real people: vendors invited and claiming their listings, reviews after the
-- wedding, rates that keep themselves current, a funnel, and four loose ends.
--
--   · Signing up never fails over the profile row (G2), and the apps can make a missing one.
--   · A vendor's owner is private (B6): nobody but Sayapatri can read vendors.owner_id.
--   · Vendors are archived, never deleted, once couples have written to them (G5).
--   · Invites (D8): Sayapatri adds a listing, hands its owner a code, and the owner claims it.
--   · Reviews (D5): the couple on a booking, once the day has passed; the vendor may reply once.
--   · Rates (H6): the `rates` function hands in new rates daily; wild ones are refused.
--   · Events (D9): the apps log steps of the journey; admins read a funnel.
--   · Help reaches a person: notes and call-back requests land in a queue the team works through.
--   · The review queue says which country a vendor is in (H7).
--
-- Safe to run again: everything is "if not exists", "or replace" or dropped first.

-- ============================================================================================
-- G2 · signing up never fails over the profile
-- ============================================================================================

-- If the profile can't be made (anything at all), the account is still created and the apps
-- make the profile on their next call to ensure_my_profile().
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into public.profiles (id, phone, role)
    values (
      new.id,
      new.phone,
      case when new.raw_user_meta_data ->> 'role' = 'vendor' then 'vendor'::public.app_role else 'couple'::public.app_role end
    )
    on conflict (id) do nothing;
  exception when others then
    raise warning 'Profile for % not made at sign-up: %', new.id, sqlerrm;
  end;
  return new;
end $$;

-- The signed-in person's profile, made now if sign-up couldn't. Never makes an admin.
create or replace function public.ensure_my_profile() returns public.profiles
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); p public.profiles;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into p from public.profiles where id = me;
  if found then return p; end if;
  insert into public.profiles (id, phone, role)
  select u.id, u.phone,
         case when u.raw_user_meta_data ->> 'role' = 'vendor' then 'vendor'::public.app_role else 'couple'::public.app_role end
    from auth.users u where u.id = me
  on conflict (id) do nothing;
  select * into p from public.profiles where id = me;
  return p;
end $$;
revoke execute on function public.ensure_my_profile() from public, anon;
grant execute on function public.ensure_my_profile() to authenticated;

-- ============================================================================================
-- G5 · vendors are archived, not deleted
-- ============================================================================================

alter table public.vendors add column if not exists archived_at timestamptz;
alter table public.vendors add column if not exists archived_reason text;

-- Couples' requests, messages and bookings hang off the vendor; deleting it would take their
-- history with it. A vendor nobody has written to can still be deleted (a mistake, a duplicate).
create or replace function public.vendors_keep_history() returns trigger
language plpgsql set search_path = public as $$
begin
  if exists (select 1 from public.requests where vendor_id = old.id) then
    raise exception 'This vendor has requests from couples, so it can''t be deleted. Archive it instead: select public.archive_vendor(''%'', ''why'');', old.id
      using errcode = '23503';
  end if;
  return old;
end $$;
drop trigger if exists vendors_keep_history on public.vendors;
create trigger vendors_keep_history before delete on public.vendors for each row execute function public.vendors_keep_history();

-- An archived listing stays dark until someone restores it on purpose.
create or replace function public.vendors_archived_dark() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.archived_at is not null and new.published then
    raise exception 'This listing is archived. Restore it (archived_at = null) before publishing it.' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists vendors_archived_dark on public.vendors;
create trigger vendors_archived_dark before insert or update of published, archived_at on public.vendors
  for each row execute function public.vendors_archived_dark();

-- Takes a listing down for good: hidden, its open requests answered so no couple is left waiting,
-- and any unused invite withdrawn. Used by archive_vendor() and by account deletion.
create or replace function public.close_vendor(p_vendor uuid, p_reason text, p_actor uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.vendors set published = false, archived_at = coalesce(archived_at, now()), archived_reason = coalesce(p_reason, archived_reason)
   where id = p_vendor;
  update public.requests set status = 'declined', hold_until = null
   where vendor_id = p_vendor and status in ('waiting', 'replied', 'held');
  delete from public.vendor_invites where vendor_id = p_vendor and claimed_at is null;
  insert into public.audit_log (actor, action, target_table, target_id, detail)
  values (p_actor, 'vendor archived', 'vendors', p_vendor::text, jsonb_build_object('reason', p_reason));
end $$;
revoke execute on function public.close_vendor(uuid, text, uuid) from public, anon, authenticated;

-- ============================================================================================
-- D8 · invites: Sayapatri adds a listing, its owner claims it with a code
-- ============================================================================================

create table if not exists public.vendor_invites (
  code text primary key check (code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  note text,                                  -- who it's for and how it went: "Ramesh, WhatsApp"
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days',
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz
);
create unique index if not exists vendor_invites_one_open on public.vendor_invites (vendor_id) where claimed_at is null;
alter table public.vendor_invites enable row level security;
drop policy if exists "admins see invites" on public.vendor_invites;
create policy "admins see invites" on public.vendor_invites for select using (public.is_admin());
revoke insert, update, delete on public.vendor_invites from anon, authenticated;

-- Wrong codes, so nobody can try them all.
create table if not exists public.claim_attempts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists claim_attempts_recent on public.claim_attempts (user_id, at);
alter table public.claim_attempts enable row level security;
revoke all on public.claim_attempts from anon, authenticated;

-- "K7QM-29XD": no 0/O or 1/I to misread over the phone. Eight characters from 32, taken from the
-- bytes a random uuid leaves fully random, so each is uniform: about 10^12 codes.
create or replace function public.new_invite_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  b bytea := uuid_send(gen_random_uuid());
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  s text := '';
  i int;
begin
  foreach i in array array[0, 1, 2, 3, 4, 5, 7, 9] loop
    s := s || substr(alphabet, 1 + get_byte(b, i) % 32, 1);
  end loop;
  return substr(s, 1, 4) || '-' || substr(s, 5, 4);
end $$;
revoke execute on function public.new_invite_code() from public, anon, authenticated;

-- A code for an unowned listing; any earlier unused one stops working.
create or replace function public.issue_invite(p_vendor uuid, p_note text default null, p_by uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare v public.vendors; c text;
begin
  select * into v from public.vendors where id = p_vendor;
  if not found then raise exception 'That vendor doesn''t exist' using errcode = '22023'; end if;
  if v.owner_id is not null then raise exception 'That listing already has an owner' using errcode = '22023'; end if;
  if v.archived_at is not null then raise exception 'That listing is archived. Restore it first.' using errcode = '22023'; end if;
  delete from public.vendor_invites where vendor_id = p_vendor and claimed_at is null;
  loop
    c := public.new_invite_code();
    begin
      insert into public.vendor_invites (code, vendor_id, note, created_by) values (c, p_vendor, nullif(trim(p_note), ''), p_by);
      exit;
    exception when unique_violation then
      null;   -- the same code twice in 10^12; draw again
    end;
  end loop;
  return c;
end $$;
revoke execute on function public.issue_invite(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.issue_invite(uuid, text, uuid) to service_role;

-- The money a country prices in, for listings added by hand.
create or replace function public.currency_of(p_country text) returns text
language sql immutable set search_path = public as $$
  select case upper(p_country)
    when 'NP' then 'NPR' when 'US' then 'USD' when 'GB' then 'GBP' when 'AU' then 'AUD' when 'CA' then 'CAD'
    when 'JP' then 'JPY' when 'QA' then 'QAR' when 'AE' then 'AED' when 'KR' then 'KRW' when 'IN' then 'INR'
    when 'DE' then 'EUR' when 'FR' then 'EUR' when 'NL' then 'EUR' when 'BE' then 'EUR' when 'PT' then 'EUR'
    when 'IE' then 'EUR' when 'ES' then 'EUR' when 'IT' then 'EUR' when 'FI' then 'EUR' when 'AT' then 'EUR'
    else 'USD' end;
$$;
revoke execute on function public.currency_of(text) from public, anon, authenticated;

-- A listing Sayapatri adds for a business that isn't on the app yet: hidden until its owner
-- claims it and it passes review like any other. Returns the code to send them.
create or replace function public.add_listing(
  p_name text, p_category public.category, p_area text, p_place text default null, p_country text default 'NP',
  p_about text default null, p_note text default null, p_by uuid default null
) returns table (vendor_id uuid, code text)
language plpgsql security definer set search_path = public as $$
declare id uuid; country text := upper(coalesce(nullif(trim(p_country), ''), 'NP')); base text;
begin
  if coalesce(trim(p_name), '') = '' then raise exception 'Say the business''s name' using errcode = '22023'; end if;
  if coalesce(trim(p_area), '') = '' then raise exception 'Say where they are' using errcode = '22023'; end if;
  base := trim(both '-' from regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g'));
  insert into public.vendors (slug, name, category, area, place, about, country, currency, published, languages)
  values (coalesce(nullif(base, ''), 'vendor') || '-' || lower(substr(replace(public.new_invite_code(), '-', ''), 1, 5)),
          trim(p_name), p_category, trim(p_area), nullif(trim(p_place), ''), nullif(trim(p_about), ''),
          country, public.currency_of(country), false, case when country = 'NP' then array['ne'] else array['ne', 'en'] end)
  returning vendors.id into id;
  vendor_id := id;
  code := public.issue_invite(id, p_note, p_by);
  return next;
end $$;
revoke execute on function public.add_listing(text, public.category, text, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.add_listing(text, public.category, text, text, text, text, text, uuid) to service_role;

-- Many at once, from a spreadsheet: copy the rows (name, what they do, city or metro,
-- neighbourhood, country, note) and paste them between $$ … $$ in the SQL editor:
--
--   select * from public.import_listings($$
--   Himalayan Lens Studio	photo	Pokhara	Lakeside	NP	Sita, WhatsApp 98…
--   Lokta Press	cards	Dallas–Fort Worth	Irving	US
--   $$);
--
-- Columns are tab-separated (what a spreadsheet copies) or, failing that, comma-separated. A
-- header row is skipped. "What they do" is the category id (photo, venue, cards…) or a word for
-- it ("photographer"). Rows that don't make sense, or that are already on Sayapatri, are skipped
-- and say why; the rest are added, hidden, each with its code.
create or replace function public.import_listings(p_rows text)
returns table (line int, name text, code text, problem text)
language plpgsql security definer set search_path = public as $$
declare
  raw text; cols text[]; n int := 0; cat public.category; added record;
  v_name text; v_cat text; v_area text; v_place text; v_country text; v_note text;
begin
  if auth.uid() is not null then raise exception 'Run this from the SQL editor' using errcode = '42501'; end if;
  foreach raw in array regexp_split_to_array(coalesce(p_rows, ''), E'\r?\n') loop
    n := n + 1;
    continue when trim(raw) = '';
    cols := case when position(E'\t' in raw) > 0 then string_to_array(raw, E'\t') else string_to_array(raw, ',') end;
    v_name := trim(cols[1]);
    v_cat := lower(trim(coalesce(cols[2], '')));
    v_area := trim(coalesce(cols[3], ''));
    v_place := nullif(trim(coalesce(cols[4], '')), '');
    v_country := upper(coalesce(nullif(trim(coalesce(cols[5], '')), ''), 'NP'));
    v_note := nullif(trim(coalesce(cols[6], '')), '');
    continue when n = 1 and lower(v_name) in ('name', 'business', 'business name');
    line := n; name := v_name; code := null; problem := null;
    cat := null;
    begin
      cat := v_cat::public.category;
    exception when invalid_text_representation then
      cat := public.category_from_word(v_cat);
    end;
    if coalesce(v_name, '') = '' then problem := 'No name';
    elsif cat is null then problem := format('"%s" isn''t a kind of vendor we know', v_cat);
    elsif v_area = '' then problem := 'No city or metro';
    elsif v_country !~ '^[A-Z]{2}$' then problem := format('"%s" isn''t a two-letter country code', v_country);
    elsif exists (select 1 from public.vendors v where lower(v.name) = lower(v_name) and lower(v.area) = lower(v_area) and v.archived_at is null) then
      problem := 'Already on Sayapatri';
    end if;
    if problem is null then
      select * into added from public.add_listing(v_name, cat, v_area, v_place, v_country, null, v_note, null);
      code := added.code;
    end if;
    return next;
  end loop;
end $$;
revoke execute on function public.import_listings(text) from public, anon, authenticated;

-- The same two, for the admin screen in the vendor app.
create or replace function public.admin_add_listing(
  p_name text, p_category public.category, p_area text, p_place text default null, p_country text default 'NP', p_note text default null
) returns table (vendor_id uuid, code text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query select * from public.add_listing(p_name, p_category, p_area, p_place, p_country, null, p_note, auth.uid());
end $$;
revoke execute on function public.admin_add_listing(text, public.category, text, text, text, text) from public, anon;
grant execute on function public.admin_add_listing(text, public.category, text, text, text, text) to authenticated;

create or replace function public.admin_invite(p_vendor uuid, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return public.issue_invite(p_vendor, p_note, auth.uid());
end $$;
revoke execute on function public.admin_invite(uuid, text) from public, anon;
grant execute on function public.admin_invite(uuid, text) to authenticated;

-- Invites not yet used, newest first, for the admin screen.
create or replace function public.open_invites()
returns table (code text, vendor_id uuid, vendor_name text, category public.category, area text, country text,
               note text, created_at timestamptz, expires_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select i.code, v.id, v.name, v.category, v.area, v.country, i.note, i.created_at, i.expires_at
    from public.vendor_invites i join public.vendors v on v.id = i.vendor_id
   where i.claimed_at is null
   order by i.created_at desc
   limit 200;
end $$;
revoke execute on function public.open_invites() from public, anon;
grant execute on function public.open_invites() to authenticated;

-- The owner types the code they were sent. Returns the listing that's now theirs, or null if the
-- code doesn't match (wrong codes are counted: ten an hour, then a wait).
create or replace function public.claim_vendor(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  inv public.vendor_invites;
  vid uuid;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.claim_attempts where user_id = me and at > now() - interval '1 hour') >= 10 then
    raise exception 'Slow down: that''s a lot of codes. Try again in an hour, or ask us to resend yours.' using errcode = '54000';
  end if;
  c := substr(c, 1, 4) || '-' || substr(c, 5, 4);
  select * into inv from public.vendor_invites where code = c for update;
  if not found or inv.claimed_at is not null then
    insert into public.claim_attempts (user_id) values (me);
    return null;
  end if;
  if inv.expires_at < now() then
    raise exception 'That code has expired. Ask us for a new one.' using errcode = '22023';
  end if;
  if exists (select 1 from public.vendors where owner_id = me and archived_at is null) then
    raise exception 'This number already has a business on Sayapatri. Sign in with the number the listing is for.' using errcode = '22023';
  end if;
  update public.vendors set owner_id = me where id = inv.vendor_id and owner_id is null and archived_at is null returning id into vid;
  if vid is null then raise exception 'That listing has already been claimed. Ask us if it should be yours.' using errcode = '22023'; end if;
  update public.vendor_invites set claimed_by = me, claimed_at = now() where code = inv.code;
  insert into public.vendor_verifications (vendor_id, status) values (vid, 'draft') on conflict (vendor_id) do nothing;
  insert into public.audit_log (actor, action, target_table, target_id, detail)
  values (me, 'listing claimed', 'vendors', vid::text, jsonb_build_object('code', inv.code));
  return vid;
end $$;
revoke execute on function public.claim_vendor(text) from public, anon;
grant execute on function public.claim_vendor(text) to authenticated;

-- Sayapatri archives a listing (closed down, a duplicate, sample data).
create or replace function public.archive_vendor(p_vendor uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Say why it''s being archived' using errcode = '22023'; end if;
  perform public.close_vendor(p_vendor, trim(p_reason), auth.uid());
end $$;
revoke execute on function public.archive_vendor(uuid, text) from public, anon;
grant execute on function public.archive_vendor(uuid, text) to authenticated;

-- Deleting an account archives its listing too, so its open requests are answered.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); v uuid;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  for v in select id from public.vendors where owner_id = me loop
    perform public.close_vendor(v, 'The owner deleted their account', me);
  end loop;
  update public.vendors set owner_id = null where owner_id = me;
  insert into public.audit_log (actor, action, target_table, target_id) values (me, 'account deleted', 'profiles', me::text);
  -- Everything else follows the profile: weddings, lagan dates, shortlist, malas, requests,
  -- devices, notifications.
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ============================================================================================
-- D5 · reviews after the wedding
-- ============================================================================================

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.requests (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null,                  -- "Aasha & Rohan", as they were when they wrote it
  wedding_month text,                         -- "Falgun 2083"
  rating int not null check (rating between 1 and 5),
  body text check (char_length(body) <= 1200),
  reply text check (char_length(reply) <= 800),
  replied_at timestamptz,
  hidden boolean not null default false,      -- Sayapatri hides abuse; the vendor can't
  created_at timestamptz not null default now()
);
create index if not exists reviews_vendor on public.reviews (vendor_id, created_at desc) where not hidden;
alter table public.reviews enable row level security;
drop policy if exists "reviews read" on public.reviews;
create policy "reviews read" on public.reviews for select using (
  (not hidden and public.vendor_visible(vendor_id)) or author_id = auth.uid() or public.is_vendor_owner(vendor_id) or public.is_admin());
revoke all on public.reviews from anon, authenticated;
-- Everything but who wrote it: the name they signed with is enough.
grant select (id, request_id, vendor_id, author_name, wedding_month, rating, body, reply, replied_at, hidden, created_at)
  on public.reviews to anon, authenticated;

alter table public.vendors add column if not exists rating numeric(2, 1);
alter table public.vendors add column if not exists review_count int not null default 0;

create or replace function public.reviews_tally() returns trigger
language plpgsql security definer set search_path = public as $$
declare v uuid := coalesce(new.vendor_id, old.vendor_id);
begin
  update public.vendors set
    rating = (select round(avg(rating)::numeric, 1) from public.reviews where vendor_id = v and not hidden),
    review_count = (select count(*)::int from public.reviews where vendor_id = v and not hidden)
   where id = v;
  return null;
end $$;
drop trigger if exists reviews_tally on public.reviews;
create trigger reviews_tally after insert or update of rating, hidden or delete on public.reviews
  for each row execute function public.reviews_tally();

-- The Gregorian day a request is for: the couple's own record first, then the vendor's calendar.
create or replace function public.request_day(p_request uuid) returns date
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select l.date_ad from public.lagan_dates l where l.wedding_id = r.wedding_id and l.date_bs = r.date_bs),
    (select c.date_ad from public.celebrations c where c.wedding_id = r.wedding_id and c.date_bs = r.date_bs limit 1),
    (select a.date_ad from public.vendor_availability a where a.vendor_id = r.vendor_id and a.date_bs = r.date_bs),
    (select s.date_ad from public.saait s where s.date_bs = r.date_bs))
    from public.requests r where r.id = p_request;
$$;
revoke execute on function public.request_day(uuid) from public, anon, authenticated;

-- The couple on a booking, once the day has passed (Nepal time), once per booking.
create or replace function public.leave_review(p_request uuid, p_rating int, p_body text default null) returns public.reviews
language plpgsql security definer set search_path = public as $$
declare r public.requests; w public.weddings; day date; rv public.reviews; vname text; owner uuid; push boolean;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_request;
  if not found or not public.is_wedding_member(r.wedding_id) then
    raise exception 'Only the couple on a booking can review it' using errcode = '42501';
  end if;
  if r.status <> 'booked' or not exists (select 1 from public.bookings where request_id = r.id) then
    raise exception 'Only a booked vendor can be reviewed' using errcode = '22023';
  end if;
  day := public.request_day(r.id);
  if day is null or day >= (now() at time zone 'Asia/Kathmandu')::date then
    raise exception 'This opens the day after the wedding' using errcode = '22023';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Say how it went, one to five' using errcode = '22023'; end if;
  if char_length(coalesce(p_body, '')) > 1200 then raise exception 'That''s a little long: 1,200 characters at most' using errcode = '22023'; end if;
  if exists (select 1 from public.reviews where request_id = r.id) then
    raise exception 'This booking has a review already' using errcode = '23505';
  end if;

  select * into w from public.weddings where id = r.wedding_id;
  insert into public.reviews (request_id, vendor_id, author_id, author_name, wedding_month, rating, body)
  values (r.id, r.vendor_id, auth.uid(),
          coalesce(nullif(concat_ws(' & ', nullif(trim(w.bride_name), ''), nullif(trim(w.groom_name), '')), ''), 'A Sayapatri couple'),
          (array['Baisakh','Jestha','Asar','Shrawan','Bhadra','Ashwin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'])
            [split_part(r.date_bs, '-', 2)::int] || ' ' || split_part(r.date_bs, '-', 1),
          p_rating, nullif(trim(p_body), ''))
  returning * into rv;

  select v.name, v.owner_id, coalesce(p.notify_replies, true) into vname, owner, push
    from public.vendors v left join public.profiles p on p.id = v.owner_id where v.id = r.vendor_id;
  if owner is not null then
    insert into public.notifications (user_id, kind, title, body, data, push)
    values (owner, 'review', rv.author_name || ' left a review: ' || rv.rating || ' of 5',
            coalesce(left(rv.body, 140), 'Open the app to read it and reply.'),
            jsonb_build_object('review_id', rv.id, 'vendor_id', r.vendor_id), push);
  end if;
  return rv;
end $$;
revoke execute on function public.leave_review(uuid, int, text) from public, anon;
grant execute on function public.leave_review(uuid, int, text) to authenticated;

-- The vendor answers a review, once, in public.
create or replace function public.reply_to_review(p_review uuid, p_reply text) returns public.reviews
language plpgsql security definer set search_path = public as $$
declare rv public.reviews; vname text;
begin
  select * into rv from public.reviews where id = p_review for update;
  if not found or not public.is_vendor_owner(rv.vendor_id) then
    raise exception 'Only the vendor can reply to their reviews' using errcode = '42501';
  end if;
  if rv.reply is not null then raise exception 'You''ve replied to this one already' using errcode = '22023'; end if;
  if coalesce(trim(p_reply), '') = '' then raise exception 'Say something in your reply' using errcode = '22023'; end if;
  if char_length(trim(p_reply)) > 800 then raise exception 'That''s a little long: 800 characters at most' using errcode = '22023'; end if;
  update public.reviews set reply = trim(p_reply), replied_at = now() where id = p_review returning * into rv;
  select name into vname from public.vendors where id = rv.vendor_id;
  if rv.author_id is not null then
    insert into public.notifications (user_id, kind, title, body, data, push)
    select rv.author_id, 'review_reply', vname || ' replied to your review', left(rv.reply, 140),
           jsonb_build_object('review_id', rv.id, 'vendor_id', rv.vendor_id), coalesce(p.notify_replies, true)
      from public.profiles p where p.id = rv.author_id;
  end if;
  return rv;
end $$;
revoke execute on function public.reply_to_review(uuid, text) from public, anon;
grant execute on function public.reply_to_review(uuid, text) to authenticated;

-- Sayapatri hides a review that breaks the rules (or shows it again).
create or replace function public.hide_review(p_review uuid, p_hidden boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update public.reviews set hidden = p_hidden where id = p_review;
  insert into public.audit_log (actor, action, target_table, target_id)
  values (auth.uid(), case when p_hidden then 'review hidden' else 'review shown' end, 'reviews', p_review::text);
end $$;
revoke execute on function public.hide_review(uuid, boolean) from public, anon;
grant execute on function public.hide_review(uuid, boolean) to authenticated;

-- The morning after a wedding, the couple is asked how each booked vendor was. Run daily by cron.
create or replace function public.ask_for_reviews() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select q.id, v.name
      from public.requests q
      join public.bookings b on b.request_id = q.id
      join public.vendors v on v.id = q.vendor_id
     where q.status = 'booked'
       and public.request_day(q.id) = (now() at time zone 'Asia/Kathmandu')::date - 1
       and not exists (select 1 from public.reviews rv where rv.request_id = q.id)
       and not exists (select 1 from public.notifications nt where nt.kind = 'review_ask' and nt.data ->> 'request_id' = q.id::text)
  loop
    perform public.notify_side(r.id, 'couple', null, 'review_ask', 'How was ' || r.name || '?',
      'Tap to leave a review. Couples planning after you will read it.');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.ask_for_reviews() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sayapatri-ask-for-reviews', '15 4 * * *', 'select public.ask_for_reviews()');   -- 10:00 in Nepal
  end if;
end $$;

-- ============================================================================================
-- B6 · the owner of a listing is private
-- ============================================================================================

-- What the vendor app asks instead of filtering vendors by owner_id.
create or replace function public.my_vendor_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.vendors where owner_id = auth.uid() and archived_at is null order by created_at limit 1;
$$;
revoke execute on function public.my_vendor_id() from public, anon;
grant execute on function public.my_vendor_id() to authenticated;

-- Every column but owner_id. Run last, so the columns above are included. A column added to
-- vendors later needs its own `grant select (…)`; the vendor tests fail until it has one.
revoke select on public.vendors from anon, authenticated;
do $$
declare cols text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum) into cols
    from pg_attribute
   where attrelid = 'public.vendors'::regclass and attnum > 0 and not attisdropped and attname <> 'owner_id';
  execute format('grant select (%s) on public.vendors to anon, authenticated', cols);
end $$;

-- ============================================================================================
-- H6 · rates, handed in daily by the `rates` function
-- ============================================================================================

alter table public.fx_rates add column if not exists source text;   -- null: typed by hand

-- Rupees per unit, e.g. {"USD": 150.3, "GBP": 200.9}. A rate more than 15% from yesterday's is
-- refused (a bad feed shouldn't move every price in the app); one only ever typed by hand may
-- move up to half or double, once, to catch up. Rupees are always 1.
create or replace function public.apply_fx_rates(p_rates jsonb, p_source text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; val numeric; cur public.fx_rates; lo numeric; hi numeric; applied jsonb := '{}'; refused jsonb := '{}';
begin
  if jsonb_typeof(p_rates) <> 'object' then raise exception 'Rates come as an object' using errcode = '22023'; end if;
  for k, val in
    select key, (value #>> '{}')::numeric from jsonb_each(p_rates) where jsonb_typeof(value) = 'number'
  loop
    continue when k = 'NPR';
    select * into cur from public.fx_rates where currency = k;
    continue when not found;   -- only the currencies the app uses
    if cur.source is null then lo := cur.npr * 0.5; hi := cur.npr * 2; else lo := cur.npr * 0.85; hi := cur.npr * 1.15; end if;
    if val is null or val <= 0 or val < lo or val > hi then
      refused := refused || jsonb_build_object(k, val);
      continue;
    end if;
    update public.fx_rates set npr = round(val, 6), updated_at = now(), source = p_source where currency = k;
    applied := applied || jsonb_build_object(k, round(val, 6));
  end loop;
  if refused <> '{}' then
    insert into public.audit_log (actor, action, target_table, target_id, detail)
    values (null, 'rates refused', 'fx_rates', p_source, jsonb_build_object('refused', refused));
  end if;
  return jsonb_build_object('applied', applied, 'refused', refused);
end $$;
revoke execute on function public.apply_fx_rates(jsonb, text) from public, anon, authenticated;
grant execute on function public.apply_fx_rates(jsonb, text) to service_role;

-- ============================================================================================
-- D9 · events, and the funnel they make
-- ============================================================================================

create table if not exists public.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid default auth.uid() references public.profiles (id) on delete set null,
  device text not null check (device ~ '^[A-Za-z0-9_-]{8,64}$'),   -- a random id the app keeps
  app text not null check (app in ('couple', 'vendor')),
  name text not null check (name ~ '^[a-z][a-z_]{1,39}$'),
  props jsonb not null default '{}' check (jsonb_typeof(props) = 'object' and pg_column_size(props) <= 1024)
);
create index if not exists events_name_at on public.events (app, name, at);
alter table public.events enable row level security;
drop policy if exists "apps log events" on public.events;
create policy "apps log events" on public.events for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());
drop policy if exists "admins read events" on public.events;
create policy "admins read events" on public.events for select using (public.is_admin());
revoke all on public.events from anon, authenticated;
-- user_id comes from the session, never from the app. Reading is for admins (the policy above).
grant insert (device, app, name, props) on public.events to anon, authenticated;
grant select on public.events to authenticated;

-- How many devices reached each step, of those that opened the app in the window. Each step
-- counts devices that also reached every step before it, so the numbers only go down.
create or replace function public.funnel(p_app text default 'couple', p_since date default current_date - 30, p_until date default current_date)
returns table (step int, name text, devices bigint, of_first numeric)
language plpgsql stable security definer set search_path = public as $$
declare steps text[];
begin
  if not public.is_admin() and auth.uid() is not null then raise exception 'Admins only' using errcode = '42501'; end if;
  steps := case p_app
    when 'vendor' then array['app_open', 'signup_started', 'signed_in', 'business_saved', 'verification_sent', 'quote_sent']
    else array['app_open', 'onboarding_done', 'vendor_viewed', 'shortlisted', 'request_sent', 'booked'] end;
  return query
  with e as (
    select ev.device, ev.name, min(ev.at) as first_at
      from public.events ev
     where ev.app = p_app and ev.at >= p_since and ev.at < p_until + 1 and ev.name = any(steps)
     group by ev.device, ev.name
  ),
  reached as (
    select s.i, s.n, e.device
      from unnest(steps) with ordinality as s(n, i)
      join e on e.name = s.n
     where not exists (
       select 1 from unnest(steps[1 : (s.i - 1)::int]) earlier(n)
        where not exists (select 1 from e e2 where e2.device = e.device and e2.name = earlier.n))
  ),
  counted as (
    select s.i, s.n, count(r.device) as c
      from unnest(steps) with ordinality as s(n, i) left join reached r on r.i = s.i
     group by s.i, s.n
  )
  select c.i::int, c.n, c.c,
         round(100.0 * c.c / nullif(first_value(c.c) over (order by c.i), 0), 1)
    from counted c order by c.i;
end $$;
revoke execute on function public.funnel(text, date, date) from public, anon;
grant execute on function public.funnel(text, date, date) to authenticated;

-- Events are for the funnel, not a record of anyone: a year is plenty.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sayapatri-forget-events', '23 3 * * *', $c$delete from public.events where at < now() - interval '400 days'$c$);
  end if;
end $$;

-- ============================================================================================
-- Help: a note, or "call me back", that a person on the team actually sees
-- ============================================================================================

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  user_id uuid default auth.uid() references public.profiles (id) on delete cascade,
  app text not null check (app in ('couple', 'vendor')),
  kind text not null check (kind in ('note', 'call', 'chat')),
  body text check (char_length(body) <= 2000),
  done_at timestamptz,
  done_by uuid references public.profiles (id) on delete set null
);
create index if not exists feedback_open on public.feedback (at) where done_at is null;
alter table public.feedback enable row level security;
drop policy if exists "send feedback" on public.feedback;
create policy "send feedback" on public.feedback for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "admins read feedback" on public.feedback;
create policy "admins read feedback" on public.feedback for select using (public.is_admin());
revoke all on public.feedback from anon, authenticated;
grant insert (app, kind, body) on public.feedback to authenticated;
grant select on public.feedback to authenticated;   -- rows: admins only (the policy above)

-- Five an hour is plenty for a person; more is a script.
create or replace function public.feedback_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.feedback where user_id = new.user_id and at > now() - interval '1 hour') >= 5 then
    raise exception 'Slow down: we''ve got your messages. We''ll be in touch.' using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists feedback_rate_limit on public.feedback;
create trigger feedback_rate_limit before insert on public.feedback for each row execute function public.feedback_rate_limit();

-- What's waiting, oldest first, with the number to call back.
create or replace function public.feedback_inbox()
returns table (id uuid, at timestamptz, app text, kind text, body text, name text, phone text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select f.id, f.at, f.app, f.kind, f.body,
         coalesce(nullif(p.full_name, ''), nullif(concat_ws(' & ', nullif(w.bride_name, ''), nullif(w.groom_name, '')), ''), v.name),
         p.phone
    from public.feedback f
    left join public.profiles p on p.id = f.user_id
    left join lateral (select ww.bride_name, ww.groom_name from public.weddings ww where ww.owner_id = f.user_id order by ww.created_at limit 1) w on true
    left join lateral (select vv.name from public.vendors vv where vv.owner_id = f.user_id and vv.archived_at is null order by vv.created_at limit 1) v on true
   where f.done_at is null
   order by f.at
   limit 200;
end $$;
revoke execute on function public.feedback_inbox() from public, anon;
grant execute on function public.feedback_inbox() to authenticated;

create or replace function public.feedback_done(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update public.feedback set done_at = now(), done_by = auth.uid() where id = p_id and done_at is null;
end $$;
revoke execute on function public.feedback_done(uuid) from public, anon;
grant execute on function public.feedback_done(uuid) to authenticated;

-- ============================================================================================
-- H7 · the review queue says which country
-- ============================================================================================

drop function if exists public.review_queue();
create or replace function public.review_queue()
returns table (
  vendor_id uuid, vendor_name text, category public.category, area text, country text, owner_phone text,
  status public.verification_status, instagram text, facebook text, tiktok text, website text,
  past_work jsonb, registration_no text, document_paths text[], reviewer_note text,
  submitted_at timestamptz, photos int, packages int
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select v.id, v.name, v.category, v.area, v.country, p.phone, vv.status, vv.instagram, vv.facebook, vv.tiktok, vv.website,
         vv.past_work, vv.registration_no, vv.document_paths, vv.reviewer_note, vv.submitted_at,
         (select count(*)::int from public.vendor_photos ph where ph.vendor_id = v.id),
         (select count(*)::int from public.vendor_packages pk where pk.vendor_id = v.id)
    from public.vendor_verifications vv
    join public.vendors v on v.id = vv.vendor_id
    left join public.profiles p on p.id = v.owner_id
   where vv.status in ('submitted', 'needs_more') and v.archived_at is null
   order by vv.submitted_at nulls last;
end $$;
revoke execute on function public.review_queue() from public, anon;
grant execute on function public.review_queue() to authenticated;
