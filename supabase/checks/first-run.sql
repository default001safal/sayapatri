-- What happened the first time someone used the real app: sign-in, their wedding, push, Mala.
-- Paste into Supabase › SQL editor and Run. It only reads.
create or replace function pg_temp.try(q text) returns text language plpgsql as $f$
declare r text;
begin
  execute q into r;
  return coalesce(r, '(none)');
exception when others then
  return 'error: ' || sqlerrm;
end $f$;

select * from (values
  ('1 accounts by sign-in',      pg_temp.try($q$select string_agg(provider || ' x' || n, ', ') from (select provider, count(*) n from auth.identities group by 1) s$q$)),
  ('2 last sign-in',             pg_temp.try($q$select to_char(max(last_sign_in_at) at time zone 'America/Los_Angeles', 'Mon DD HH24:MI') || ' (your time)' from auth.users$q$)),
  ('3 profiles',                 pg_temp.try($q$select string_agg(role::text || ' x' || n, ', ') from (select role, count(*) n from public.profiles group by 1) s$q$)),
  ('4 weddings / lagan dates',   pg_temp.try($q$select (select count(*) from public.weddings) || ' / ' || (select count(*) from public.lagan_dates)$q$)),
  ('5 phones for push',          pg_temp.try($q$select string_agg(app || ' ' || coalesce(platform, '?') || ' x' || n, ', ') from (select app, platform, count(*) n from public.devices group by 1, 2) s$q$)),
  ('6 Mala, last 5 asks',        pg_temp.try($q$select string_agg(source || case when ok then '' else ' FAILED' end || coalesce(' (' || error || ')', '') || ', ' || coalesce(latency_ms::text, '?') || ' ms', ' | ' order by created_at desc) from (select * from public.mala_runs order by created_at desc limit 5) s$q$)),
  ('7 malas saved',              pg_temp.try($q$select count(*)::text from public.malas$q$)),
  ('8 app steps, last 2 hours',  pg_temp.try($q$select string_agg(name || ' x' || n, ', ' order by n desc) from (select name, count(*) n from public.events where at > now() - interval '2 hours' group by 1 order by 2 desc limit 15) s$q$)),
  ('9 inbox notifications',      pg_temp.try($q$select count(*) || ' (' || count(*) filter (where sent_at is null) || ' not sent yet)' from public.notifications$q$))
) as t(check_name, result)
order by 1;
