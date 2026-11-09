// Applies every migration, then runs the newer ones again: each must be safe to re-run, because
// they get pasted into the dashboard's SQL editor as well as pushed with the CLI.
import { readdirSync, readFileSync } from 'node:fs';
import { boot } from './db.mjs';
const { client, stop } = await boot();
// Everything from the integrity migration on is meant to be pasted, so all of it must re-run.
let failed = 0;
for (const f of readdirSync('../migrations').filter((x) => x.endsWith('.sql') && x >= '20261111').sort()) {
  try { await client.query(readFileSync(`../migrations/${f}`, 'utf8')); console.log('rerun ok', f); }
  catch (e) { failed++; console.log('RERUN FAIL', f, e.message); }
}
await stop();
process.exit(failed ? 1 : 0);
