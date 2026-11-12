-- Platform: the server pieces the apps need beyond tables.
--
--   · search_vendors(): "photographer", free on my three dates, sorted by how many of them.
--   · delete_my_account(): Apple requires it; everything of yours goes, your listing goes dark.
--   · notifications: an outbox written by triggers, an in-app inbox, and device tokens for push.
--     The `notify` edge function delivers them.
--   · review_queue() and review_vendor(): the admin side of verification.
--   · pg_cron: lapsed holds released, and couples reminded before a hold runs out.

-- ============================================================================================
-- Dates as people say them
-- ============================================================================================

create or replace function public.bs_label(p_date_bs text) returns text
language sql immutable as $$
  select (array['Baisakh','Jestha','Asar','Shrawan','Bhadra','Ashwin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'])
           [split_part(p_date_bs, '-', 2)::int] || ' ' || split_part(p_date_bs, '-', 3)::int;
$$;

-- ============================================================================================
-- What a vendor comes to, for a guest count
-- ============================================================================================
-- The cheapest way to book them: their cheapest package, or else their listed prices read the
-- way the app reads them (venue and catering per plate, photo for two days, makeup for the
-- bride and four family). Mirrors priceFor() in supabase/functions/mala/pricing.ts.

create or replace function public.vendor_from_amount(p_vendor uuid, p_guests int)
returns int language sql stable set search_path = public as $$
  select coalesce(
    (select min(case when p.unit = 'plate' then p.price * p_guests else p.price end)
       from public.vendor_packages p where p.vendor_id = p_vendor),
    (select case
              when v.category in ('venue', 'catering') and p0.unit = 'plate' then p0.amount * p_guests
              when v.category = 'photo' and p0.unit = 'day' then p0.amount * 2
              when v.category = 'makeup' and p1.unit = 'person' then p0.amount + p1.amount * 4
              else p0.amount
            end
       from public.vendors v
       cross join lateral (select amount, unit from public.vendor_prices where vendor_id = v.id order by sort, id limit 1) p0
       left join lateral (select amount, unit from public.vendor_prices where vendor_id = v.id order by sort, id offset 1 limit 1) p1 on true
      where v.id = p_vendor),
    0);
$$;

-- ============================================================================================
-- D7 · search
-- ============================================================================================

alter table public.vendors add column if not exists search tsvector
  generated always as (to_tsvector('simple',
    coalesce(name, '') || ' ' || coalesce(area, '') || ' ' || coalesce(place, '') || ' ' ||
    coalesce(kind, '') || ' ' || coalesce(about, ''))) stored;
create index if not exists vendors_search on public.vendors using gin (search);

-- The words people type for each category.
create or replace function public.category_from_word(w text) returns public.category
language sql immutable as $$
  select case
    when w ~ '^(venue|venues|hall|halls|palace|banquet|party|lawn|resort|hotel)$' then 'venue'
    when w ~ '^(photo|photos|photographer|photographers|photography|video|videographer|film|films|camera|cinematic)$' then 'photo'
    when w ~ '^(makeup|make-up|beauty|bridal|parlour|parlor|salon)$' then 'makeup'
    when w ~ '^(mehendi|mehndi|henna|mehandi)$' then 'mehendi'
    when w ~ '^(catering|caterer|caterers|food|bhoj|feast|khana)$' then 'catering'
    when w ~ '^(decor|decoration|decorations|decorator|flowers|florist|mandap)$' then 'decor'
    when w ~ '^(pandit|pundit|priest|purohit|puja)$' then 'pandit'
    when w ~ '^(band|baja|panche|music|musicians|naumati)$' then 'band'
  end::public.category;
$$;

-- Category words that also describe a style ("cinematic", "lawn", "hotel", "bridal") pick the
-- category and still narrow the results; plain nouns ("photographer", "venue") only pick it.
create or replace function public.word_describes(w text) returns boolean
language sql immutable as $$
  select w ~ '^(lawn|palace|banquet|resort|hotel|party|cinematic|film|films|video|bridal|bhoj|feast|flowers|mandap|naumati)$';
$$;

-- Published vendors matching the words, in a category, big enough for the guests, in an area;
-- each with the lagan dates (of those given) they are free on. Free on the most dates first,
-- then cheapest. Category words ("photographer") pick the category; everything else matches
-- the vendor's name, area, place, kind and description, by prefix.
create or replace function public.search_vendors(
  p_query text default '',
  p_category public.category default null,
  p_dates text[] default '{}',
  p_guests int default 300,
  p_area text default null,
  p_limit int default 50
) returns table (
  id uuid, slug text, name text, category public.category, area text, place text, kind text,
  capacity int, verified_in text, film text, reply_minutes int,
  from_amount int, free_dates text[], free_count int, cover_path text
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
    elsif w !~ '^(in|for|near|a|an|the|and|with|on|free|wedding|weddings|nepal|my|our)$' then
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
         (select ph.storage_path from public.vendor_photos ph where ph.vendor_id = v.id order by ph.sort limit 1) as cover_path
    from public.vendors v
   where v.published
     and (cat is null or v.category = cat)
     and (q is null or v.search @@ q)
     and (p_area is null or v.area = p_area)
     and (p_guests is null or v.capacity is null or v.capacity >= p_guests)
   order by free_count desc, from_amount asc, v.name
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
grant execute on function public.search_vendors(text, public.category, text[], int, text, int) to anon, authenticated;

-- ============================================================================================
-- E3 · delete my account
-- ============================================================================================
-- Messages and bookings outlive the people who wrote them (the other side still needs their
-- half of the conversation), so those links go to null rather than taking the rows with them.

alter table public.messages alter column sender_id drop not null;
alter table public.messages drop constraint if exists messages_sender_id_fkey;
alter table public.messages add constraint messages_sender_id_fkey
  foreign key (sender_id) references public.profiles (id) on delete set null;
alter table public.bookings drop constraint if exists bookings_confirmed_by_fkey;
alter table public.bookings add constraint bookings_confirmed_by_fkey
  foreign key (confirmed_by) references public.profiles (id) on delete set null;
alter table public.vendor_verifications drop constraint if exists vendor_verifications_reviewed_by_fkey;
alter table public.vendor_verifications add constraint vendor_verifications_reviewed_by_fkey
  foreign key (reviewed_by) references public.profiles (id) on delete set null;

-- The message policy compared sender_id to auth.uid(); a null sender is nobody's to mark read.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  -- A vendor's listing goes dark rather than staying up with nobody to answer it.
  update public.vendors set published = false, owner_id = null where owner_id = me;
  insert into public.audit_log (actor, action, target_table, target_id) values (me, 'account deleted', 'profiles', me::text);
  -- Everything else follows the profile: weddings, lagan dates, shortlist, malas, requests,
  -- devices, notifications.
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ============================================================================================
-- D3 · notifications: devices, an outbox, an inbox
-- ============================================================================================

create table if not exists public.devices (
  token text primary key,                    -- an Expo push token
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text check (platform in ('ios', 'android', 'web')),
  app text not null default 'couple' check (app in ('couple', 'vendor')),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists devices_user on public.devices (user_id);
alter table public.devices enable row level security;
drop policy if exists "own devices" on public.devices;
create policy "own devices" on public.devices for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,                        -- 'message', 'request', 'held', 'quote', 'booked', 'declined', 'cancelled', 'hold_ending'
  title text not null,
  body text not null,
  data jsonb not null default '{}',          -- { "request_id": "…" } so a tap opens the right chat
  push boolean not null default true,        -- false: in-app only (they turned push off)
  created_at timestamptz not null default now(),
  read_at timestamptz,
  sent_at timestamptz,                       -- set by the notify function, push or not
  attempts int not null default 0,
  error text
);
create index if not exists notifications_inbox on public.notifications (user_id, created_at desc);
create index if not exists notifications_outbox on public.notifications (created_at) where sent_at is null;
alter table public.notifications enable row level security;
drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications for select using (user_id = auth.uid());
revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;
drop policy if exists "mark own read" on public.notifications;
create policy "mark own read" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- Who gets told about a request: the couple's side or the vendor's side, but never the sender.
create or replace function public.notify_side(p_request uuid, p_side text, p_except uuid, p_kind text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, data, push)
  select u.id, p_kind, p_title, p_body, jsonb_build_object('request_id', p_request), coalesce(pr.notify_replies, true)
    from (
      select w.owner_id as id from public.requests r join public.weddings w on w.id = r.wedding_id
       where r.id = p_request and p_side = 'couple'
      union
      select m.user_id from public.requests r join public.wedding_members m on m.wedding_id = r.wedding_id
       where r.id = p_request and p_side = 'couple'
      union
      select v.owner_id from public.requests r join public.vendors v on v.id = r.vendor_id
       where r.id = p_request and p_side = 'vendor'
    ) u
    join public.profiles pr on pr.id = u.id
   where u.id is not null and u.id is distinct from p_except;
end $$;
revoke execute on function public.notify_side(uuid, text, uuid, text, text, text) from public, anon, authenticated;

-- A new request: tell the vendor.
create or replace function public.notify_new_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_side(new.id, 'vendor', auth.uid(), 'request',
    'New request for ' || public.bs_label(new.date_bs),
    new.guests || ' guests' || coalesce(' · from ' || new.source, '') || '. Reply soon: couples book whoever answers first.');
  return new;
end $$;
drop trigger if exists notify_new_request on public.requests;
create trigger notify_new_request after insert on public.requests for each row execute function public.notify_new_request();

-- A message: tell the other side.
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r public.requests; vendor_name text; from_vendor boolean;
begin
  select * into r from public.requests where id = new.request_id;
  select name, owner_id = new.sender_id into vendor_name, from_vendor from public.vendors where id = r.vendor_id;
  if from_vendor then
    perform public.notify_side(r.id, 'couple', new.sender_id, 'message', vendor_name, left(new.body, 140));
  else
    perform public.notify_side(r.id, 'vendor', new.sender_id, 'message',
      'Message about ' || public.bs_label(r.date_bs), left(new.body, 140));
  end if;
  return new;
end $$;
drop trigger if exists notify_message on public.messages;
create trigger notify_message after insert on public.messages for each row execute function public.notify_message();

-- A request moving: tell whoever didn't move it.
create or replace function public.notify_request_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare vendor_name text; day text := public.bs_label(new.date_bs);
begin
  select name into vendor_name from public.vendors where id = new.vendor_id;
  if new.status is distinct from old.status then
    case new.status
      when 'held' then
        perform public.notify_side(new.id, 'couple', auth.uid(), 'held', vendor_name || ' is holding ' || day,
          'Nobody else can book it until ' || to_char(new.hold_until at time zone 'Asia/Kathmandu', 'FMDD Mon') || '.');
      when 'booked' then
        perform public.notify_side(new.id, 'couple', auth.uid(), 'booked', 'Booked: ' || vendor_name, day || ' is yours. शुभ विवाह!');
        perform public.notify_side(new.id, 'vendor', auth.uid(), 'booked', 'Booked for ' || day, 'The couple confirmed. It''s in your calendar.');
      when 'declined' then
        perform public.notify_side(new.id, 'couple', auth.uid(), 'declined', vendor_name || ' can''t do ' || day,
          'Mala can find someone else who is free that day.');
      when 'cancelled' then
        perform public.notify_side(new.id, 'vendor', auth.uid(), 'cancelled', 'Request for ' || day || ' cancelled',
          'The couple has gone another way. The day is free again.');
      else null;
    end case;
  end if;
  if new.quote is distinct from old.quote and new.quote is not null then
    perform public.notify_side(new.id, 'couple', auth.uid(), 'quote', vendor_name || ' sent a quote',
      'Rs ' || to_char(new.quote_amount, 'FM99,99,99,999') || ' for ' || day || '. Every line is in the chat.');
  end if;
  return new;
end $$;
drop trigger if exists notify_request_change on public.requests;
create trigger notify_request_change after update on public.requests for each row execute function public.notify_request_change();

-- Two days before a hold runs out, remind the couple. Run hourly by cron.
alter table public.requests add column if not exists hold_reminded_at timestamptz;
create or replace function public.remind_expiring_holds() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select q.id, q.date_bs, v.name from public.requests q join public.vendors v on v.id = q.vendor_id
     where q.status = 'held' and q.hold_reminded_at is null
       and q.hold_until between now() and now() + interval '48 hours'
     for update of q skip locked
  loop
    perform public.notify_side(r.id, 'couple', null, 'hold_ending', r.name || '’s hold ends soon',
      public.bs_label(r.date_bs) || ' is held for two more days. Book it, or let it go.');
    update public.requests set hold_reminded_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.remind_expiring_holds(), public.expire_holds(uuid, text) from public, anon, authenticated;

-- ============================================================================================
-- D4 · the admin side of verification
-- ============================================================================================

-- A later migration adds a column to what this returns; dropping first keeps this re-runnable.
drop function if exists public.review_queue();
create or replace function public.review_queue()
returns table (
  vendor_id uuid, vendor_name text, category public.category, area text, owner_phone text,
  status public.verification_status, instagram text, facebook text, tiktok text, website text,
  past_work jsonb, registration_no text, document_paths text[], reviewer_note text,
  submitted_at timestamptz, photos int, packages int
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select v.id, v.name, v.category, v.area, p.phone, vv.status, vv.instagram, vv.facebook, vv.tiktok, vv.website,
         vv.past_work, vv.registration_no, vv.document_paths, vv.reviewer_note, vv.submitted_at,
         (select count(*)::int from public.vendor_photos ph where ph.vendor_id = v.id),
         (select count(*)::int from public.vendor_packages pk where pk.vendor_id = v.id)
    from public.vendor_verifications vv
    join public.vendors v on v.id = vv.vendor_id
    left join public.profiles p on p.id = v.owner_id
   where vv.status in ('submitted', 'needs_more')
   order by vv.submitted_at nulls last;
end $$;

-- approve (with the month for the badge), ask for more (with what's missing), or reject.
create or replace function public.review_vendor(p_vendor uuid, p_decision public.verification_status, p_note text default null, p_badge text default null)
returns public.vendor_verifications language plpgsql security definer set search_path = public as $$
declare v public.vendor_verifications;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_decision not in ('approved', 'needs_more', 'rejected') then
    raise exception 'Approve, ask for more, or reject' using errcode = '22023';
  end if;
  if p_decision = 'needs_more' and coalesce(trim(p_note), '') = '' then
    raise exception 'Say what is missing' using errcode = '22023';
  end if;
  update public.vendor_verifications
     set status = p_decision, reviewer_note = p_note,
         badge_month = case when p_decision = 'approved' then coalesce(p_badge, badge_month) else badge_month end
   where vendor_id = p_vendor returning * into v;
  if v.vendor_id is null then raise exception 'Nothing to review for that vendor' using errcode = '22023'; end if;
  perform 1 from public.vendors where id = p_vendor;
  insert into public.notifications (user_id, kind, title, body, data)
  select owner_id, 'verification',
         case p_decision when 'approved' then 'You’re verified' when 'needs_more' then 'One more thing for your verification' else 'About your verification' end,
         case p_decision when 'approved' then 'Couples can find you now.' else coalesce(p_note, 'Open the app for details.') end,
         jsonb_build_object('vendor_id', p_vendor)
    from public.vendors where id = p_vendor and owner_id is not null;
  return v;
end $$;
revoke execute on function public.review_queue(), public.review_vendor(uuid, public.verification_status, text, text) from public, anon;
grant execute on function public.review_queue(), public.review_vendor(uuid, public.verification_status, text, text) to authenticated;

-- ============================================================================================
-- D6 · scheduled jobs (pg_cron is on every Supabase project; skipped where it isn't)
-- ============================================================================================

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('sayapatri-expire-holds', '*/5 * * * *', 'select public.expire_holds()');
    perform cron.schedule('sayapatri-hold-reminders', '7 * * * *', 'select public.remind_expiring_holds()');
  end if;
end $$;

-- ============================================================================================
-- The notify function's side: take a batch to deliver, without two runs taking the same one
-- ============================================================================================

create or replace function public.claim_notifications(p_limit int default 200)
returns setof public.notifications language sql security definer set search_path = public as $$
  update public.notifications n
     set attempts = n.attempts + 1
   where n.id in (
     select id from public.notifications
      where sent_at is null and attempts < 5
        -- a failed one waits a little longer each time
        and created_at < now() - make_interval(secs => attempts * attempts * 30)
      order by created_at
      limit least(greatest(p_limit, 1), 500)
      for update skip locked)
  returning n.*;
$$;
revoke execute on function public.claim_notifications(int) from public, anon, authenticated;

-- Only the Mala function needs this, with the service role; nobody should count someone else's runs.
revoke execute on function public.mala_runs_today(uuid) from public, anon, authenticated;
-- Revoking from PUBLIC isn't enough on Supabase, which grants anon execute directly.
-- (A later migration replaces this function with a four-argument one; re-running is then a no-op.)
do $$ begin
  revoke execute on function public.mala_candidates(uuid, text, int) from anon;
exception when undefined_function then null;
end $$;
