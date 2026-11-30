// The ceremony samples must load on a database that already has vendors, and be safe twice.
import { readFileSync } from 'node:fs';
import { boot } from './db.mjs';
const { client, stop } = await boot();
let failed = 0;
try {
  await client.query(readFileSync('../seed.sql', 'utf8'));
  // The live project was seeded before these three existed, so take them back out first.
  await client.query(`delete from public.vendors where slug in ('ganesh-jyotish','sayapatri-phool','pandit-ramesh')`);
  const sql = readFileSync('../add-ceremony-samples.sql', 'utf8');
  const before = (await client.query(`select count(*)::int n from public.vendors`)).rows[0].n;
  await client.query(sql);
  const after = (await client.query(`select count(*)::int n from public.vendors`)).rows[0].n;
  await client.query(sql);
  const twice = (await client.query(`select count(*)::int n from public.vendors`)).rows[0].n;
  const { rows } = await client.query(
    `select slug, category::text, published, (select count(*)::int from public.vendor_prices p where p.vendor_id = v.id) prices,
            (select count(*)::int from public.vendor_availability a where a.vendor_id = v.id) days, events::text[] ev
       from public.vendors v where slug in ('ganesh-jyotish','sayapatri-phool','pandit-ramesh') order by slug`,
  );
  console.log(`vendors ${before} -> ${after}, again -> ${twice}`);
  for (const r of rows) console.log(' ', r.slug, '|', r.category, '| published', r.published, '| prices', r.prices, '| days', r.days, '| events', (r.ev || []).join(','));
  if (after - before !== 3) throw new Error('expected three new vendors');
  if (twice !== after) throw new Error('running it twice added more');
  if (rows.length !== 3) throw new Error('not all three landed');
  if (!rows.every((r) => r.published && r.prices > 0 && r.days > 0)) throw new Error('a sample is incomplete');
  if (!rows.find((r) => r.slug === 'pandit-ramesh').ev.includes('rites')) throw new Error('the pandit does not work a shraddha');
  console.log('ceremony samples ok');
} catch (e) { failed++; console.log('FAIL', e.message); }
await stop();
process.exit(failed ? 1 : 0);
