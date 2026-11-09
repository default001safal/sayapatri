// Loads seed.sql on top of every migration, so the sample vendors always match the schema.
import { readFileSync } from 'node:fs';
import { boot } from './db.mjs';
const { client, stop } = await boot();
let failed = 0;
try {
  await client.query(readFileSync('../seed.sql', 'utf8'));
  const { rows } = await client.query(`select count(*)::int as n, count(*) filter (where country <> 'NP')::int as abroad, count(*) filter (where ships_abroad)::int as ships from public.vendors`);
  console.log(`seed ok: ${rows[0].n} vendors, ${rows[0].abroad} abroad, ${rows[0].ships} ship abroad`);
} catch (e) { failed++; console.log('SEED FAIL', e.message); }
await stop();
process.exit(failed ? 1 : 0);
