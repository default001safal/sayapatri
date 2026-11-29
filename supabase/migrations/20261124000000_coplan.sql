-- ============================================================================================
-- Co-plan: the family plans the wedding together.
--
--   · Everyone on a wedding is a row in wedding_members, the couple included, with what they are
--     to the couple, whose side, and what they can do: couple, book (book and pay too),
--     plan (plan with you) or look (just look). Budget and payments stay hidden from anyone the
--     couple hasn't shown them to.
--   · The couple invites by phone number. An invite works for one number, for seven days. If
--     the person who uses it signs in with that number, they're in; anyone else asks to join,
--     and the couple lets them in or not.
--   · A family chat for each wedding, with vendors shared into it and votes that end at a set
--     time. The couple makes the final call.
--   · Who does what: a member can be handed kinds of vendor (Buwa: pandit), and each member
--     picks how much they hear.
--
-- Safe to paste twice.
-- ============================================================================================

-- ---------- Members ----------
alter table public.wedding_members add column if not exists name text;
alter table public.wedding_members add column if not exists side text;
alter table public.wedding_members add column if not exists access text not null default 'plan';
alter table public.wedding_members add column if not exists sees_money boolean not null default false;
alter table public.wedding_members add column if not exists jobs public.category[] not null default '{}';
alter table public.wedding_members add column if not exists notify text not null default 'all';
alter table public.wedding_members add column if not exists invited_by uuid references public.profiles (id) on delete set null;
alter table public.wedding_members add column if not exists joined_at timestamptz not null default now();
alter table public.wedding_members drop constraint if exists wedding_members_side_check;
alter table public.wedding_members add constraint wedding_members_side_check check (side is null or side in ('bride', 'groom'));
alter table public.wedding_members drop constraint if exists wedding_members_access_check;
alter table public.wedding_members add constraint wedding_members_access_check check (access in ('couple', 'book', 'plan', 'look'));
alter table public.wedding_members drop constraint if exists wedding_members_notify_check;
alter table public.wedding_members add constraint wedding_members_notify_check check (notify in ('all', 'mine', 'evening'));
alter table public.wedding_members drop constraint if exists wedding_members_name_check;
alter table public.wedding_members add constraint wedding_members_name_check check (name is null or length(name) between 1 and 60);

-- The one who started the plan is a member too: one list of who's planning, one place for
-- everyone's settings.
create or replace function public.weddings_add_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.wedding_members (wedding_id, user_id, name, side, access, sees_money, relation)
  values (new.id, new.owner_id,
          case when new.planner_role = 'Groom' then new.groom_name else coalesce(new.bride_name, new.groom_name) end,
          case new.planner_role when 'Bride' then 'bride' when 'Groom' then 'groom' else null end,
          'couple', true, new.planner_role)
  on conflict (wedding_id, user_id) do update set access = 'couple', sees_money = true;
  return new;
end $$;
drop trigger if exists weddings_add_owner on public.weddings;
create trigger weddings_add_owner after insert on public.weddings for each row execute function public.weddings_add_owner();

insert into public.wedding_members (wedding_id, user_id, name, side, access, sees_money, relation)
select w.id, w.owner_id,
       case when w.planner_role = 'Groom' then w.groom_name else coalesce(w.bride_name, w.groom_name) end,
       case w.planner_role when 'Bride' then 'bride' when 'Groom' then 'groom' else null end,
       'couple', true, w.planner_role
  from public.weddings w
on conflict (wedding_id, user_id) do update set access = 'couple', sees_money = true;

-- The owner never changes, whoever edits the wedding.
create or replace function public.weddings_keep_owner() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.owner_id is distinct from old.owner_id and current_user in ('anon', 'authenticated') then
    new.owner_id := old.owner_id;
  end if;
  return new;
end $$;
drop trigger if exists weddings_keep_owner on public.weddings;
create trigger weddings_keep_owner before update on public.weddings for each row execute function public.weddings_keep_owner();

-- ---------- What each member can do ----------
-- The caller's access on a wedding: 'couple', 'book', 'plan', 'look', or null if they're not on it.
create or replace function public.wedding_access(w uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.weddings where id = w and owner_id = auth.uid()) then 'couple'
    else (select access from public.wedding_members where wedding_id = w and user_id = auth.uid())
  end;
$$;
create or replace function public.is_couple(w uuid) returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.wedding_access(w) = 'couple', false) $$;
create or replace function public.can_book(w uuid) returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.wedding_access(w) in ('couple', 'book'), false) $$;
create or replace function public.can_plan(w uuid) returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.wedding_access(w) in ('couple', 'book', 'plan'), false) $$;
create or replace function public.sees_money(w uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.wedding_access(w) = 'couple', false)
      or exists (select 1 from public.wedding_members where wedding_id = w and user_id = auth.uid() and sees_money);
$$;

-- The couple edits the wedding; members read it.
drop policy if exists "couple edits wedding" on public.weddings;
create policy "couple edits wedding" on public.weddings for update using (public.is_couple(id)) with check (public.is_couple(id));

-- Members are changed only through the functions below.
drop policy if exists "owner manages members" on public.wedding_members;
revoke insert, update, delete on public.wedding_members from anon, authenticated;

-- Dates and celebrations are the couple's to set; everyone sees them.
drop policy if exists "lagan dates" on public.lagan_dates;
drop policy if exists "lagan dates read" on public.lagan_dates;
drop policy if exists "lagan dates write" on public.lagan_dates;
create policy "lagan dates read" on public.lagan_dates for select using (public.is_wedding_member(wedding_id));
create policy "lagan dates write" on public.lagan_dates for all using (public.is_couple(wedding_id)) with check (public.is_couple(wedding_id));

drop policy if exists "celebrations" on public.celebrations;
drop policy if exists "celebrations read" on public.celebrations;
drop policy if exists "celebrations write" on public.celebrations;
create policy "celebrations read" on public.celebrations for select using (public.is_wedding_member(wedding_id));
create policy "celebrations write" on public.celebrations for all using (public.is_couple(wedding_id)) with check (public.is_couple(wedding_id));

-- Saving vendors and stringing malas: anyone who plans. Who saved it is kept.
alter table public.shortlist add column if not exists added_by uuid references public.profiles (id) on delete set null default auth.uid();
drop policy if exists "shortlist" on public.shortlist;
drop policy if exists "shortlist read" on public.shortlist;
drop policy if exists "shortlist write" on public.shortlist;
create policy "shortlist read" on public.shortlist for select using (public.is_wedding_member(wedding_id));
create policy "shortlist write" on public.shortlist for all using (public.can_plan(wedding_id)) with check (public.can_plan(wedding_id));

drop policy if exists "malas" on public.malas;
drop policy if exists "malas read" on public.malas;
drop policy if exists "malas write" on public.malas;
create policy "malas read" on public.malas for select using (public.is_wedding_member(wedding_id));
create policy "malas write" on public.malas for all using (public.can_plan(wedding_id)) with check (public.can_plan(wedding_id));

-- Asking a vendor: anyone who plans. Who asked is kept, so the family sees one chat per vendor.
alter table public.requests add column if not exists asked_by uuid references public.profiles (id) on delete set null default auth.uid();
-- Who asked and who saved come from the session, never from what the phone sends.
create or replace function public.stamp_asker() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_table_name = 'requests' then new.asked_by := auth.uid(); else new.added_by := auth.uid(); end if;
  end if;
  return new;
end $$;
drop trigger if exists requests_stamp_asker on public.requests;
create trigger requests_stamp_asker before insert on public.requests for each row execute function public.stamp_asker();
drop trigger if exists shortlist_stamp_saver on public.shortlist;
create trigger shortlist_stamp_saver before insert on public.shortlist for each row execute function public.stamp_asker();

drop policy if exists "couple sends request" on public.requests;
create policy "couple sends request" on public.requests for insert with check (public.can_plan(wedding_id));

-- Writing to a vendor: the vendor, or anyone on the wedding who plans.
create or replace function public.can_write_request(req uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.requests r
     where r.id = req and (public.is_vendor_owner(r.vendor_id) or public.can_plan(r.wedding_id))
  );
$$;
drop policy if exists "message send" on public.messages;
create policy "message send" on public.messages for insert with check (sender_id = auth.uid() and public.can_write_request(request_id));

-- Booking and cancelling are for the couple and whoever they let book, however it's attempted.
create or replace function public.requests_guard_booking() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null
     and new.status is distinct from old.status
     and new.status in ('booked', 'cancelled')
     and not public.is_vendor_owner(new.vendor_id)
     and not public.is_admin()
     and not public.can_book(new.wedding_id) then
    raise exception 'Only the couple, or someone they let book, can do that. Ask them in the family chat.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists requests_guard_booking on public.requests;
create trigger requests_guard_booking before update of status on public.requests
  for each row execute function public.requests_guard_booking();

-- Paying: the same people, and only if they can see the money.
create or replace function public.payments_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_vendor_owner(new.vendor_id) and not public.is_admin()
     and not (public.can_book(new.wedding_id) and public.sees_money(new.wedding_id)) then
    raise exception 'Only the couple, or someone they let pay, can pay the advance.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists payments_guard on public.payments;
create trigger payments_guard before insert on public.payments for each row execute function public.payments_guard();

drop policy if exists "payments: the couple, the vendor, admins" on public.payments;
create policy "payments: the couple, the vendor, admins" on public.payments for select
  using ((public.is_wedding_member(wedding_id) and public.sees_money(wedding_id)) or public.is_vendor_owner(vendor_id) or public.is_admin());

-- What the app shows about a booking's advance: hidden from members who don't see the money.
create or replace function public.booking_payment(p_request uuid)
returns table (booking_id uuid, amount int, advance int, currency text, paid_at timestamptz, paid_with text, payable boolean)
language sql stable security definer set search_path = public as $$
  select b.id, b.amount, b.advance, coalesce(v.currency, 'NPR'), b.advance_paid_at,
         (select p.provider::text from public.payments p
           where p.booking_id = b.id and p.status = 'completed' and not p.test
           order by p.completed_at desc limit 1),
         b.advance_paid_at is null and b.advance >= 10 and coalesce(v.currency, 'NPR') = 'NPR'
    from public.bookings b
    join public.requests r on r.id = b.request_id
    join public.vendors v on v.id = r.vendor_id
   where b.request_id = p_request
     and ((public.is_wedding_member(r.wedding_id) and public.sees_money(r.wedding_id))
          or public.is_vendor_owner(r.vendor_id) or public.is_admin());
$$;
revoke all on function public.booking_payment(uuid) from public, anon;
grant execute on function public.booking_payment(uuid) to authenticated;

-- The budget band, for those who see the money; 'unsure' for everyone else.
create or replace function public.wedding_budget(w uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when public.sees_money(w) then budget else 'unsure' end from public.weddings where id = w and public.is_wedding_member(w);
$$;
revoke all on function public.wedding_budget(uuid) from public, anon;
grant execute on function public.wedding_budget(uuid) to authenticated;

-- ---------- Invites ----------
create table if not exists public.wedding_invites (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  code text unique not null,
  name text not null check (length(name) between 1 and 60),
  relation text,
  side text check (side is null or side in ('bride', 'groom')),
  access text not null default 'plan' check (access in ('couple', 'book', 'plan', 'look')),
  sees_money boolean not null default false,
  phone text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  cancelled_at timestamptz
);
create index if not exists wedding_invites_wedding on public.wedding_invites (wedding_id, created_at desc);
alter table public.wedding_invites enable row level security;
revoke insert, update, delete on public.wedding_invites from anon, authenticated;
drop policy if exists "the couple sees their invites" on public.wedding_invites;
create policy "the couple sees their invites" on public.wedding_invites for select using (public.is_couple(wedding_id));

-- Someone used an invite from a number it wasn't sent to: the couple decides.
create table if not exists public.join_requests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  invite_id uuid references public.wedding_invites (id) on delete set null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  phone text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  approved boolean,
  decided_by uuid references public.profiles (id) on delete set null
);
create unique index if not exists join_requests_open on public.join_requests (wedding_id, user_id) where decided_at is null;
alter table public.join_requests enable row level security;
revoke insert, update, delete on public.join_requests from anon, authenticated;
drop policy if exists "the couple and the asker" on public.join_requests;
create policy "the couple and the asker" on public.join_requests for select using (user_id = auth.uid() or public.is_couple(wedding_id));

-- Numbers compare on their last ten digits, so +977 98…, 98… and 0098… are the same phone.
create or replace function public.same_phone(a text, b text) returns boolean
language sql immutable as $$
  select length(regexp_replace(coalesce(a, ''), '\D', '', 'g')) >= 7
     and right(regexp_replace(coalesce(a, ''), '\D', '', 'g'), 10) = right(regexp_replace(coalesce(b, ''), '\D', '', 'g'), 10);
$$;

-- A short code that reads clearly aloud: no 0/O, no 1/I.
create or replace function public.coplan_code() returns text
language plpgsql volatile set search_path = public as $$
declare b bytea := uuid_send(gen_random_uuid()); alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; s text := ''; i int;
begin
  for i in 0..7 loop s := s || substr(alphabet, 1 + get_byte(b, i) % 32, 1); end loop;
  return s;
end $$;
revoke execute on function public.coplan_code() from public, anon, authenticated;

-- Activity lines in the family chat ("Ama joined"), written by the database, never by a phone.
create table if not exists public.family_messages (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  author_name text,
  kind text not null default 'text' check (kind in ('text', 'vendor', 'vote', 'activity')),
  body text check (body is null or length(body) between 1 and 2000),
  vendor_id uuid references public.vendors (id) on delete set null,
  vote_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists family_messages_wedding on public.family_messages (wedding_id, created_at);

create or replace function public.family_activity(p_wedding uuid, p_body text) returns void
language sql security definer set search_path = public as $$
  insert into public.family_messages (wedding_id, kind, body) values (p_wedding, 'activity', p_body);
$$;
revoke execute on function public.family_activity(uuid, text) from public, anon, authenticated;

-- Who a member is called, for activity lines and the chat.
create or replace function public.member_name(p_wedding uuid, p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select name from public.wedding_members where wedding_id = p_wedding and user_id = p_user), 'Someone');
$$;

-- The couple makes an invite. Returns its code, to send by WhatsApp, Viber or text.
create or replace function public.create_invite(
  p_wedding uuid, p_name text, p_relation text default null, p_side text default null,
  p_access text default 'plan', p_sees_money boolean default false, p_phone text default null
) returns public.wedding_invites
language plpgsql security definer set search_path = public as $$
declare inv public.wedding_invites; open_count int;
begin
  if not public.is_couple(p_wedding) then raise exception 'Only the couple can invite people' using errcode = '42501'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Who is it? Add their name' using errcode = '22023'; end if;
  if p_phone is not null and length(regexp_replace(p_phone, '\D', '', 'g')) < 7 then
    raise exception 'That phone number looks too short' using errcode = '22023';
  end if;
  select count(*) into open_count from public.wedding_invites
   where wedding_id = p_wedding and used_at is null and cancelled_at is null and expires_at > now();
  if open_count >= 20 then raise exception 'That''s a lot of invites waiting. Cancel some first.' using errcode = '54000'; end if;
  insert into public.wedding_invites (wedding_id, code, name, relation, side, access, sees_money, phone, created_by)
  values (p_wedding, public.coplan_code(), trim(p_name), nullif(trim(p_relation), ''), p_side, coalesce(p_access, 'plan'),
          coalesce(p_sees_money, false) or coalesce(p_access, 'plan') = 'couple', nullif(trim(p_phone), ''), auth.uid())
  returning * into inv;
  return inv;
end $$;
revoke all on function public.create_invite(uuid, text, text, text, text, boolean, text) from public, anon;
grant execute on function public.create_invite(uuid, text, text, text, text, boolean, text) to authenticated;

-- Another seven days, same code.
create or replace function public.resend_invite(p_invite uuid) returns public.wedding_invites
language plpgsql security definer set search_path = public as $$
declare inv public.wedding_invites;
begin
  select * into inv from public.wedding_invites where id = p_invite;
  if inv.id is null or not public.is_couple(inv.wedding_id) then raise exception 'Not your invite' using errcode = '42501'; end if;
  if inv.used_at is not null then raise exception 'They''ve already joined' using errcode = '22023'; end if;
  update public.wedding_invites set expires_at = now() + interval '7 days', cancelled_at = null where id = p_invite returning * into inv;
  return inv;
end $$;
revoke all on function public.resend_invite(uuid) from public, anon;
grant execute on function public.resend_invite(uuid) to authenticated;

create or replace function public.cancel_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.wedding_invites;
begin
  select * into inv from public.wedding_invites where id = p_invite;
  if inv.id is null or not public.is_couple(inv.wedding_id) then raise exception 'Not your invite' using errcode = '42501'; end if;
  update public.wedding_invites set cancelled_at = now() where id = p_invite and used_at is null;
end $$;
revoke all on function public.cancel_invite(uuid) from public, anon;
grant execute on function public.cancel_invite(uuid) to authenticated;

-- Tell the couple (owner and partner) something about their wedding.
create or replace function public.notify_couple(p_wedding uuid, p_kind text, p_title text, p_body text, p_data jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, data, push)
  select m.user_id, p_kind, p_title, p_body, p_data, true
    from public.wedding_members m
   where m.wedding_id = p_wedding and m.access = 'couple' and m.user_id is distinct from auth.uid();
$$;
revoke execute on function public.notify_couple(uuid, text, text, text, jsonb) from public, anon, authenticated;

-- Someone types the code they were sent. 'joined' if they signed in with the number it was sent
-- to; 'asked' if not, and the couple decides; 'member' if they're already on the plan; 'wrong' if
-- the code doesn't match an invite.
drop function if exists public.redeem_invite(text);
create or replace function public.redeem_invite(p_code text)
returns table (result text, wedding uuid, invite_name text)
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  inv public.wedding_invites;
  my_phone text;
  couple_name text;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.claim_attempts where user_id = me and at > now() - interval '1 hour') >= 10 then
    raise exception 'Slow down: that''s a lot of codes. Try again in an hour, or ask them to send it again.' using errcode = '54000';
  end if;
  select * into inv from public.wedding_invites i where i.code = c for update;
  -- A code that doesn't match counts against the hourly limit, so it returns rather than raises.
  if inv.id is null or inv.cancelled_at is not null then
    insert into public.claim_attempts (user_id) values (me);
    return query select 'wrong'::text, null::uuid, null::text; return;
  end if;
  if exists (select 1 from public.wedding_members m where m.wedding_id = inv.wedding_id and m.user_id = me) then
    return query select 'member'::text, inv.wedding_id, inv.name; return;
  end if;
  if inv.used_at is not null then
    raise exception 'Someone has already used that invite. Ask them to send you a new one.' using errcode = '22023';
  end if;
  if inv.expires_at < now() then
    raise exception 'That invite has run out. Ask them to send it again.' using errcode = '22023';
  end if;
  -- One plan per person: someone already on another wedding leaves it first.
  if exists (select 1 from public.wedding_members m where m.user_id = me) then
    raise exception 'You''re already on a wedding plan. Leave it in Profile first, then use this code.' using errcode = '22023';
  end if;
  select u.phone into my_phone from auth.users u where u.id = me;
  select coalesce(nullif(concat_ws(' & ', w.bride_name, w.groom_name), ''), 'the couple') into couple_name from public.weddings w where w.id = inv.wedding_id;

  if inv.phone is not null and public.same_phone(inv.phone, my_phone) then
    insert into public.wedding_members (wedding_id, user_id, name, relation, side, access, sees_money, invited_by)
    values (inv.wedding_id, me, inv.name, inv.relation, inv.side, inv.access, inv.sees_money, inv.created_by);
    update public.wedding_invites set used_by = me, used_at = now() where id = inv.id;
    perform public.family_activity(inv.wedding_id, inv.name || ' joined');
    perform public.notify_couple(inv.wedding_id, 'joined', inv.name || ' joined your plan', 'They see the same dates, vendors and replies now.', jsonb_build_object('wedding_id', inv.wedding_id));
    return query select 'joined'::text, inv.wedding_id, inv.name; return;
  end if;

  insert into public.join_requests (wedding_id, invite_id, user_id, name, phone)
  values (inv.wedding_id, inv.id, me, inv.name, my_phone)
  on conflict (wedding_id, user_id) where decided_at is null do nothing;
  perform public.notify_couple(inv.wedding_id, 'join_request', inv.name || '''s invite was used',
    'By ' || coalesce('a different number, ' || my_phone, 'someone without a phone number') || '. Let them in only if it''s really them.',
    jsonb_build_object('wedding_id', inv.wedding_id));
  return query select 'asked'::text, inv.wedding_id, inv.name;
end $$;
revoke all on function public.redeem_invite(text) from public, anon;
grant execute on function public.redeem_invite(text) to authenticated;

-- What a code opens, before using it: whose wedding, where and when, what they'd join as, and
-- whether it was sent to this phone (then joining is instant). Wrong codes count against the
-- same hourly limit as using one. Changes nothing else.
drop function if exists public.preview_invite(text);
create or replace function public.preview_invite(p_code text)
returns table (
  result text, bride_name text, groom_name text, city text, dates text[], invite_name text,
  relation text, side text, access text, sees_money boolean, for_me boolean
)
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  inv public.wedding_invites;
  w public.weddings;
  my_phone text;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.claim_attempts where user_id = me and at > now() - interval '1 hour') >= 10 then
    raise exception 'Slow down: that''s a lot of codes. Try again in an hour, or ask them to send it again.' using errcode = '54000';
  end if;
  select * into inv from public.wedding_invites i where i.code = c;
  if inv.id is null or inv.cancelled_at is not null then
    insert into public.claim_attempts (user_id) values (me);
    return query select 'wrong'::text, null::text, null::text, null::text, null::text[], null::text, null::text, null::text, null::text, null::boolean, null::boolean;
    return;
  end if;
  select * into w from public.weddings where id = inv.wedding_id;
  select u.phone into my_phone from auth.users u where u.id = me;
  return query select
    case
      when exists (select 1 from public.wedding_members m where m.wedding_id = inv.wedding_id and m.user_id = me) then 'member'
      when inv.used_at is not null then 'used'
      when inv.expires_at < now() then 'expired'
      else 'ok'
    end,
    w.bride_name, w.groom_name, w.city,
    array(select d.date_bs from public.lagan_dates d where d.wedding_id = w.id order by d.date_bs),
    inv.name, inv.relation, inv.side, inv.access, inv.sees_money,
    inv.phone is not null and public.same_phone(inv.phone, my_phone);
end $$;
revoke all on function public.preview_invite(text) from public, anon;
grant execute on function public.preview_invite(text) to authenticated;

-- The couple lets someone in, or doesn't.
create or replace function public.decide_join(p_request uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare jr public.join_requests; inv public.wedding_invites;
begin
  select * into jr from public.join_requests where id = p_request for update;
  if jr.id is null or not public.is_couple(jr.wedding_id) then raise exception 'Not yours to decide' using errcode = '42501'; end if;
  if jr.decided_at is not null then return; end if;
  update public.join_requests set decided_at = now(), approved = p_approve, decided_by = auth.uid() where id = p_request;
  if not p_approve then
    insert into public.notifications (user_id, kind, title, body, data)
    values (jr.user_id, 'join_declined', 'Not this time', 'The couple didn''t add you to their plan. Ask them if you think that''s a mistake.', '{}');
    return;
  end if;
  select * into inv from public.wedding_invites where id = jr.invite_id;
  insert into public.wedding_members (wedding_id, user_id, name, relation, side, access, sees_money, invited_by)
  values (jr.wedding_id, jr.user_id, jr.name, inv.relation, inv.side, coalesce(inv.access, 'look'), coalesce(inv.sees_money, false), auth.uid())
  on conflict (wedding_id, user_id) do nothing;
  update public.wedding_invites set used_by = jr.user_id, used_at = now() where id = jr.invite_id and used_at is null;
  perform public.family_activity(jr.wedding_id, jr.name || ' joined');
  insert into public.notifications (user_id, kind, title, body, data)
  values (jr.user_id, 'joined', 'You''re in', 'You see the same dates, vendors and replies as the couple now.', jsonb_build_object('wedding_id', jr.wedding_id));
end $$;
revoke all on function public.decide_join(uuid, boolean) from public, anon;
grant execute on function public.decide_join(uuid, boolean) to authenticated;

-- The couple changes what someone can do. The couple themselves can't be changed or removed.
create or replace function public.update_member(
  p_wedding uuid, p_user uuid, p_access text default null, p_sees_money boolean default null,
  p_side text default null, p_name text default null, p_jobs public.category[] default null
) returns void
language plpgsql security definer set search_path = public as $$
declare m public.wedding_members;
begin
  if not public.is_couple(p_wedding) then raise exception 'Only the couple can change this' using errcode = '42501'; end if;
  select * into m from public.wedding_members where wedding_id = p_wedding and user_id = p_user for update;
  if m.user_id is null then raise exception 'They aren''t on this plan' using errcode = '22023'; end if;
  if m.access = 'couple' and p_access is not null and p_access <> 'couple' then
    raise exception 'The couple stays the couple' using errcode = '22023';
  end if;
  update public.wedding_members set
    access = coalesce(p_access, access),
    sees_money = case when coalesce(p_access, access) = 'couple' then true else coalesce(p_sees_money, sees_money) end,
    side = coalesce(p_side, side),
    name = coalesce(nullif(trim(p_name), ''), name),
    jobs = coalesce(p_jobs, jobs)
  where wedding_id = p_wedding and user_id = p_user;
end $$;
revoke all on function public.update_member(uuid, uuid, text, boolean, text, text, public.category[]) from public, anon;
grant execute on function public.update_member(uuid, uuid, text, boolean, text, text, public.category[]) to authenticated;

create or replace function public.remove_member(p_wedding uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.wedding_members;
begin
  if not public.is_couple(p_wedding) then raise exception 'Only the couple can remove someone' using errcode = '42501'; end if;
  select * into m from public.wedding_members where wedding_id = p_wedding and user_id = p_user;
  if m.user_id is null then return; end if;
  if m.access = 'couple' then raise exception 'Nobody can remove the couple from their own plan' using errcode = '22023'; end if;
  delete from public.wedding_members where wedding_id = p_wedding and user_id = p_user;
  perform public.family_activity(p_wedding, coalesce(m.name, 'Someone') || ' was removed from the plan');
end $$;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

-- Leaving: anyone but whoever started the plan.
create or replace function public.leave_wedding(p_wedding uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.wedding_members;
begin
  if exists (select 1 from public.weddings where id = p_wedding and owner_id = auth.uid()) then
    raise exception 'You started this plan, so it stays yours' using errcode = '22023';
  end if;
  select * into m from public.wedding_members where wedding_id = p_wedding and user_id = auth.uid();
  if m.user_id is null then return; end if;
  delete from public.wedding_members where wedding_id = p_wedding and user_id = auth.uid();
  perform public.family_activity(p_wedding, coalesce(m.name, 'Someone') || ' left the plan');
end $$;
revoke all on function public.leave_wedding(uuid) from public, anon;
grant execute on function public.leave_wedding(uuid) to authenticated;

-- Each member picks how much they hear, and what they're called.
create or replace function public.set_my_notify(p_wedding uuid, p_notify text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_notify not in ('all', 'mine', 'evening') then raise exception 'Pick everything, my jobs and votes, or an evening summary' using errcode = '22023'; end if;
  update public.wedding_members set notify = p_notify where wedding_id = p_wedding and user_id = auth.uid();
  if not found then raise exception 'You aren''t on this plan' using errcode = '42501'; end if;
end $$;
revoke all on function public.set_my_notify(uuid, text) from public, anon;
grant execute on function public.set_my_notify(uuid, text) to authenticated;

-- ---------- The family chat ----------
alter table public.family_messages enable row level security;
revoke update, delete on public.family_messages from anon, authenticated;
drop policy if exists "family reads" on public.family_messages;
create policy "family reads" on public.family_messages for select using (public.is_wedding_member(wedding_id));
drop policy if exists "family writes" on public.family_messages;
create policy "family writes" on public.family_messages for insert with check (
  author_id = auth.uid() and kind in ('text', 'vendor') and public.is_wedding_member(wedding_id)
);

-- The author's name is stamped from the member list, whatever the phone sends.
create or replace function public.family_messages_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.author_id is not null then new.author_name := public.member_name(new.wedding_id, new.author_id); end if;
  if new.kind = 'text' and new.body is null then raise exception 'Write something first' using errcode = '22023'; end if;
  if new.kind = 'vendor' and new.vendor_id is null then raise exception 'Which vendor?' using errcode = '22023'; end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists family_messages_stamp on public.family_messages;
create trigger family_messages_stamp before insert on public.family_messages for each row execute function public.family_messages_stamp();

create table if not exists public.family_votes (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  question text not null check (length(question) between 1 and 200),
  vendor_id uuid references public.vendors (id) on delete set null,
  ends_at timestamptz not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.family_ballots (
  vote_id uuid references public.family_votes (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  choice text not null check (choice in ('yes', 'unsure', 'no')),
  at timestamptz not null default now(),
  primary key (vote_id, user_id)
);
alter table public.family_votes enable row level security;
alter table public.family_ballots enable row level security;
revoke insert, update, delete on public.family_votes, public.family_ballots from anon, authenticated;
drop policy if exists "family sees votes" on public.family_votes;
create policy "family sees votes" on public.family_votes for select using (public.is_wedding_member(wedding_id));
drop policy if exists "family sees ballots" on public.family_ballots;
create policy "family sees ballots" on public.family_ballots for select using (
  exists (select 1 from public.family_votes v where v.id = vote_id and public.is_wedding_member(v.wedding_id))
);

-- A vote: anyone who plans can ask. It ends at a set time; the couple makes the final call.
create or replace function public.start_vote(p_wedding uuid, p_question text, p_vendor uuid default null, p_hours int default 24)
returns public.family_votes
language plpgsql security definer set search_path = public as $$
declare v public.family_votes;
begin
  if not public.can_plan(p_wedding) then raise exception 'Ask the couple to start a vote' using errcode = '42501'; end if;
  if p_hours is null or p_hours < 1 or p_hours > 168 then raise exception 'A vote runs for an hour to a week' using errcode = '22023'; end if;
  insert into public.family_votes (wedding_id, question, vendor_id, ends_at, created_by)
  values (p_wedding, trim(p_question), p_vendor, now() + make_interval(hours => p_hours), auth.uid())
  returning * into v;
  insert into public.family_messages (wedding_id, author_id, author_name, kind, body, vendor_id, vote_id)
  values (p_wedding, auth.uid(), public.member_name(p_wedding, auth.uid()), 'vote', v.question, p_vendor, v.id);
  return v;
end $$;
revoke all on function public.start_vote(uuid, text, uuid, int) from public, anon;
grant execute on function public.start_vote(uuid, text, uuid, int) to authenticated;

create or replace function public.cast_vote(p_vote uuid, p_choice text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.family_votes;
begin
  select * into v from public.family_votes where id = p_vote;
  if v.id is null or not public.is_wedding_member(v.wedding_id) then raise exception 'Not your vote' using errcode = '42501'; end if;
  if not public.can_plan(v.wedding_id) then raise exception 'You''re here to look. Ask the couple if you''d like to vote too.' using errcode = '42501'; end if;
  if p_choice not in ('yes', 'unsure', 'no') then raise exception 'Pick yes, maybe or no' using errcode = '22023'; end if;
  if v.ends_at < now() then raise exception 'That vote has ended' using errcode = '22023'; end if;
  insert into public.family_ballots (vote_id, user_id, choice) values (p_vote, auth.uid(), p_choice)
  on conflict (vote_id, user_id) do update set choice = excluded.choice, at = now();
end $$;
revoke all on function public.cast_vote(uuid, text) from public, anon;
grant execute on function public.cast_vote(uuid, text) to authenticated;

-- ---------- Who hears what ----------
-- Bookings, holds, hold reminders and requests to join always reach everyone they concern.
-- Otherwise: 'all' hears everything; 'mine' hears votes and the kinds of vendor they look after;
-- 'evening' hears nothing on the lock screen and gets one summary at 7 pm.
create or replace function public.member_wants_push(p_wedding uuid, p_user uuid, p_kind text, p_category public.category default null)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_kind in ('booked', 'held', 'hold_ending', 'join_request', 'joined', 'summary') then true
    else coalesce((
      select case m.notify
        when 'all' then true
        when 'mine' then p_kind = 'vote' or (p_category is not null and p_category = any (m.jobs))
        else false
      end
      from public.wedding_members m where m.wedding_id = p_wedding and m.user_id = p_user), true)
  end;
$$;

create or replace function public.notify_side(p_request uuid, p_side text, p_except uuid, p_kind text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.requests; cat public.category;
begin
  select * into r from public.requests where id = p_request;
  select category into cat from public.vendors where id = r.vendor_id;
  insert into public.notifications (user_id, kind, title, body, data, push)
  select u.id, p_kind, p_title, p_body, jsonb_build_object('request_id', p_request),
         coalesce(pr.notify_replies, true) and (p_side = 'vendor' or public.member_wants_push(r.wedding_id, u.id, p_kind, cat))
    from (
      select w.owner_id as id from public.weddings w where w.id = r.wedding_id and p_side = 'couple'
      union
      select m.user_id from public.wedding_members m where m.wedding_id = r.wedding_id and p_side = 'couple'
      union
      select v.owner_id from public.vendors v where v.id = r.vendor_id and p_side = 'vendor'
    ) u
    join public.profiles pr on pr.id = u.id
   where u.id is not null and u.id is distinct from p_except;
end $$;
revoke execute on function public.notify_side(uuid, text, uuid, text, text, text) from public, anon, authenticated;

-- A family message: the rest of the family hears it, as they chose.
create or replace function public.notify_family() returns trigger
language plpgsql security definer set search_path = public as $$
declare kind text := case new.kind when 'vote' then 'vote' else 'family' end;
begin
  if new.kind = 'activity' then return new; end if;
  insert into public.notifications (user_id, kind, title, body, data, push)
  select m.user_id, kind,
         case new.kind when 'vote' then coalesce(new.author_name, 'Someone') || ' started a vote' else coalesce(new.author_name, 'Family chat') end,
         left(coalesce(new.body, 'Shared a vendor'), 140),
         jsonb_build_object('family', new.wedding_id),
         public.member_wants_push(new.wedding_id, m.user_id, kind)
    from public.wedding_members m
   where m.wedding_id = new.wedding_id and m.user_id is distinct from new.author_id;
  return new;
end $$;
drop trigger if exists notify_family on public.family_messages;
create trigger notify_family after insert on public.family_messages for each row execute function public.notify_family();

-- Bookings appear in the family chat, so nobody misses them.
create or replace function public.family_booking_line() returns trigger
language plpgsql security definer set search_path = public as $$
declare vname text;
begin
  if new.status = 'booked' and old.status is distinct from 'booked' then
    select name into vname from public.vendors where id = new.vendor_id;
    perform public.family_activity(new.wedding_id,
      coalesce(public.member_name(new.wedding_id, auth.uid()), 'The couple') || ' booked ' || vname || ' for ' || public.bs_label(new.date_bs));
  end if;
  return new;
end $$;
drop trigger if exists family_booking_line on public.requests;
create trigger family_booking_line after update of status on public.requests for each row execute function public.family_booking_line();

-- 7 pm in Nepal: one line for everyone who asked for an evening summary.
create or replace function public.evening_summaries() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.notifications (user_id, kind, title, body, data, push)
  select m.user_id, 'summary', 'Today on your wedding plan',
         count(*) || case when count(*) = 1 then ' thing' else ' things' end || ' happened: replies, quotes and the family chat.',
         jsonb_build_object('wedding_id', m.wedding_id), true
    from public.wedding_members m
    join public.notifications nt on nt.user_id = m.user_id
   where m.notify = 'evening' and nt.kind <> 'summary' and nt.read_at is null and nt.created_at > now() - interval '1 day'
   group by m.user_id, m.wedding_id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.evening_summaries() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sayapatri-evening-summaries', '15 13 * * *', 'select public.evening_summaries()');   -- 19:00 in Nepal
  end if;
end $$;

-- ---------- Live in the apps ----------
do $$
declare t text;
begin
  foreach t in array array['family_messages', 'family_ballots', 'wedding_members', 'join_requests'] loop
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Leaving Sayapatri ----------
-- Deleting an account already removes its memberships (on delete cascade); family messages stay,
-- with the name they were written under.

-- ---------- Who can call what ----------
-- Policies use these four, so every role can run them; the rest are internal.
revoke execute on function public.wedding_access(uuid), public.can_book(uuid), public.member_name(uuid, uuid),
  public.member_wants_push(uuid, uuid, text, public.category), public.same_phone(text, text) from public, anon, authenticated;
