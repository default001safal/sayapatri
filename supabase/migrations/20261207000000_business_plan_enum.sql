-- The Business plan (संस्था), for hotels, banquets and anyone with more than one hall, branch or
-- trade. Postgres won't use a new enum value in the same transaction that adds it, so this line
-- is on its own: paste and run this file first, then 20261207000100_business_plan.sql.
-- Safe to run twice.

alter type public.vendor_plan add value if not exists 'business';
