// Applies every migration, then runs the newer ones again: each must be safe to re-run, because
// they get pasted into the dashboard's SQL editor as well as pushed with the CLI.
import { readFileSync } from 'node:fs';
import { boot } from './db.mjs';
const { client, stop } = await boot();
for (const f of ['20261111000000_integrity.sql', '20261112000000_platform.sql', '20261113000000_vendor_side.sql']) {
  try { await client.query(readFileSync(`../migrations/${f}`, 'utf8')); console.log('rerun ok', f); }
  catch (e) { console.log('RERUN FAIL', f, e.message); }
}
await stop();
