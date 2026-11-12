// Refreshes fx_rates once a day from a public rates feed (see feed.ts). Called by pg_cron with
// the same secret as `notify` (see the README):
//
//   supabase functions deploy rates --no-verify-jwt
//
// The database has the last word: apply_fx_rates() refuses a rate more than 15% from yesterday's,
// so a bad feed can't move every price in the app. What it refused is in audit_log.

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

import { FEEDS, fresh, toRupees, type Feed } from './feed.ts';

const env = (k: string, d = '') => Deno.env.get(k) ?? d;
const SECRET = env('NOTIFY_SECRET');

async function fetchFeed(): Promise<{ feed: Feed; url: string }> {
  const errors: string[] = [];
  for (const url of FEEDS) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const feed = (await res.json()) as Feed;
      if (!fresh(feed)) throw new Error(`stale (${feed.date ?? 'no date'})`);
      return { feed, url };
    } catch (err) {
      errors.push(`${new URL(url).host}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw new Error(`No feed answered: ${errors.join('; ')}`);
}

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get('x-notify-secret') !== SECRET) return new Response('No', { status: 401 });
  try {
    const { feed, url } = await fetchFeed();
    const rates = toRupees(feed);
    const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY', env('SUPABASE_SECRET_KEY')), { auth: { persistSession: false } });
    const { data, error } = await db.rpc('apply_fx_rates', { p_rates: rates, p_source: `${new URL(url).host} ${feed.date}` });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ date: feed.date, ...(data as object) });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
});
