-- A vendor should know which ceremony a request is for.
--
-- my_requests() joins the plan but never returned its kind, so the vendor app had nothing to show
-- and fell back to "Bride & Groom" on a pasni. This adds the kind and the name on the plan.
--
-- Paste this whole file into the Supabase SQL editor, after 20261128000000_events.sql.
-- Safe to run twice.

-- The return type gains three columns, and Postgres won't let CREATE OR REPLACE change that,
-- so the old one goes first. Nothing depends on it but the vendor app's RPC call.
drop function if exists public.my_requests();

create function public.my_requests()
returns table (
  id uuid, vendor_id uuid, date_bs text, guests int, status public.request_status, source text,
  package_id uuid, quote jsonb, quote_amount int, hold_until timestamptz, visit_at timestamptz,
  created_at timestamptz, updated_at timestamptz,
  bride_name text, groom_name text, planner_role text, city text, abroad boolean, lives_in text, budget text,
  plan text, lives_city text, celebration_kind text, celebration_country text, celebration_city text,
  event_kind text, subject_name text, event_title text
)
language sql stable security definer set search_path = public as $$
  select r.id, r.vendor_id, r.date_bs, r.guests, r.status, r.source, r.package_id, r.quote, r.quote_amount,
         r.hold_until, r.visit_at, r.created_at, r.updated_at,
         w.bride_name, w.groom_name, w.planner_role, w.city, w.abroad, w.lives_in, w.budget,
         w.plan, w.lives_city, c.kind, c.country, c.city,
         w.kind::text, w.subject_name, public.event_title(w)
    from public.requests r
    join public.weddings w on w.id = r.wedding_id
    join public.vendors v on v.id = r.vendor_id
    left join public.celebrations c on c.id = r.celebration_id
   where v.owner_id = auth.uid()
   order by r.updated_at desc;
$$;

-- CREATE OR REPLACE hands EXECUTE back to PUBLIC, so take it away again.
revoke execute on function public.my_requests() from public, anon;
grant execute on function public.my_requests() to authenticated;
