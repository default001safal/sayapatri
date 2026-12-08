-- Getting in before launch: a preview code lets the team (and anyone they give it to) past the
-- Opening soon page in the family app and the pre-enrolment screen in the vendor app.
--
--   · preview_codes     the codes that work. Nobody can read them; add one with the insert below.
--   · unlock_preview()  checks a code; once signed in, it also marks the account as a tester.
--   · is_tester()       testers, like admins, can create a listing before Magh 1.
--
-- Add a code of your own after running this file (not in the repository):
--   insert into public.preview_codes (code, label) values ('YOUR-CODE', 'Team');
--
-- Paste after 20261209000000_prelaunch.sql. Safe to run twice.

create table if not exists public.preview_codes (
  code text primary key check (char_length(code) between 6 and 40),
  label text,
  created_at timestamptz not null default now()
);
alter table public.preview_codes enable row level security;
revoke all on public.preview_codes from anon, authenticated;

create table if not exists public.testers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text,
  created_at timestamptz not null default now()
);
alter table public.testers enable row level security;
revoke all on public.testers from anon, authenticated;

create or replace function public.is_tester() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.testers where user_id = auth.uid());
$$;
revoke execute on function public.is_tester() from public, anon;
grant execute on function public.is_tester() to authenticated;

-- True when the code works. A wrong code is slow, so guessing is slow too.
create or replace function public.unlock_preview(p_code text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare ok boolean := exists (select 1 from public.preview_codes where code = upper(trim(coalesce(p_code, ''))));
begin
  if not ok then
    perform pg_sleep(1);
    return false;
  end if;
  if auth.uid() is not null then
    insert into public.testers (user_id, code) values (auth.uid(), upper(trim(p_code))) on conflict (user_id) do nothing;
  end if;
  return true;
end $$;
revoke execute on function public.unlock_preview(text) from public;
grant execute on function public.unlock_preview(text) to anon, authenticated;

-- As in the pre-launch file, with testers allowed to list before Magh 1.
create or replace function public.assign_founding() returns trigger
language plpgsql set search_path = public as $$
declare place int; until date; held boolean;
begin
  if tg_op = 'INSERT' then
    if current_user in ('anon', 'authenticated') then
      if not public.is_admin() and not public.is_tester() and current_date < (select vendors_open from public.launch where id = 1) then
        raise exception 'Listing opens on Magh 1. Until then, pre-enrol on the website to hold a founding place' using errcode = '42501';
      end if;
      new.plan := 'free'; new.plan_until := null; new.founding_no := null;
      new.extra_spaces := 0; new.extra_branches := 0; new.extra_categories := 0;
    end if;
  elsif (new.plan is distinct from old.plan or new.plan_until is distinct from old.plan_until or new.founding_no is distinct from old.founding_no
         or new.extra_spaces is distinct from old.extra_spaces or new.extra_branches is distinct from old.extra_branches
         or new.extra_categories is distinct from old.extra_categories)
        and current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.plan := old.plan; new.plan_until := old.plan_until; new.founding_no := old.founding_no;
    new.extra_spaces := old.extra_spaces; new.extra_branches := old.extra_branches; new.extra_categories := old.extra_categories;
  end if;
  if new.owner_id is null or new.founding_no is not null or (tg_op = 'UPDATE' and old.owner_id is not null) then
    return new;
  end if;
  held := public.use_blueprint(new.owner_id, new.id);
  place := public.take_founding_place(held);
  if place is not null then
    select founding_until into until from public.launch where id = 1;
    new.founding_no := place;
    new.plan := case when new.category = 'venue' then 'business' else 'premium' end;
    new.plan_until := until;
  end if;
  return new;
end $$;
