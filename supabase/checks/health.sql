-- Sayapatri health check. Paste into Supabase › SQL editor and Run. It only reads: the one thing
-- it makes is a helper that disappears when the editor's session ends.
create or replace function pg_temp.try(q text) returns text language plpgsql as $f$
declare r text;
begin
  execute q into r;
  return coalesce(r, '(none)');
exception when others then
  return 'not set up: ' || sqlerrm;
end $f$;

select * from (values
  ('01 database update applied',      pg_temp.try($q$select case when to_regclass('public.payments') is not null and to_regclass('public.vendor_invites') is not null then 'yes' else 'NO' end$q$)),
  ('02 scheduled jobs',               pg_temp.try($q$select string_agg(jobname || case when active then '' else ' (OFF)' end, ', ' order by jobname) from cron.job$q$)),
  ('03 vault secrets',                pg_temp.try($q$select string_agg(name, ', ' order by name) from vault.secrets$q$)),
  ('04 calls out, last day',          pg_temp.try($q$select string_agg('HTTP ' || coalesce(status_code::text, 'error') || ' x' || n, ', ') from (select status_code, count(*) n from net._http_response where created > now() - interval '1 day' group by 1) s$q$)),
  ('05 exchange rates updated',       pg_temp.try($q$select max(updated_at)::text from public.fx_rates$q$)),
  ('06 phones registered for push',   pg_temp.try($q$select count(*)::text from public.devices$q$)),
  ('07 notifications not yet sent',   pg_temp.try($q$select count(*)::text from public.notifications where sent_at is null$q$)),
  ('08 mala answers, last week',      pg_temp.try($q$select string_agg(source || coalesce(' (' || error || ')', '') || ' x' || n, '; ') from (select source, error, count(*) n from public.mala_runs where created_at > now() - interval '7 days' group by 1, 2) s$q$)),
  ('09 accounts by sign-in',          pg_temp.try($q$select string_agg(provider || ' x' || n, ', ') from (select provider, count(*) n from auth.identities group by 1) s$q$)),
  ('10 admins',                       pg_temp.try($q$select count(*)::text from public.profiles where role = 'admin'$q$)),
  ('11 sample vendors still live',    pg_temp.try($q$select count(*)::text from public.vendors where published and archived_at is null and slug in ('panche-baja','newari-feast','heritage-courtyard','candid-cinematic','bridal-makeup','henna-studio','riverside-palace','himal-films','phool-decor','vedic-pandit','annapurna-hall','garden-lawn','mandap-floral','frames-sujan','patan-light','glow-bridal','lakeside-resort')$q$)),
  ('12 photo buckets',                pg_temp.try($q$select string_agg(id || coalesce(' ' || (file_size_limit / 1048576) || 'MB', ' no size limit'), ', ' order by id) from storage.buckets$q$))
) as t(check_name, result)
order by 1;
