// The parts of the rates function that don't need the network. From the repo root:
//   npx -y tsx supabase/functions/rates/rates.test.ts
import { fresh, toRupees } from './feed.ts';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

// The feed's numbers on 12 Nov 2026, trimmed.
const feed = { date: '2026-11-12', usd: { npr: 149.97164608, inr: 93.68836238, gbp: 0.74918987, eur: 0.89588492, aud: 1.45423198, cad: 1.42032976, jpy: 158.79902189, qar: 3.64, aed: 3.6725, krw: 1333.52783503 } };
const r = toRupees(feed);
ok('a dollar in rupees', r.USD === 149.971646, r.USD);
ok('a pound in rupees', Math.abs(r.GBP - 200.18) < 0.01, r.GBP);
ok('a yen is about a rupee', Math.abs(r.JPY - 0.944) < 0.001, r.JPY);
ok('the rupee is pegged near 1.6 to the Indian rupee', Math.abs(r.INR - 1.6) < 0.01, r.INR);
ok('every currency we use', Object.keys(r).sort().join() === 'AED,AUD,CAD,EUR,GBP,INR,JPY,KRW,QAR,USD', Object.keys(r));
ok('rupees themselves are never sent', !('NPR' in r));

const gaps = toRupees({ date: '2026-11-12', usd: { npr: 150, gbp: 0, eur: 'x', aud: -1, cad: null, jpy: Infinity } });
ok('zero, text, negative, null and infinity are left out', Object.keys(gaps).join() === 'USD', gaps);
let threw = '';
try { toRupees({ date: '2026-11-12', usd: { usd: 1 } }); } catch (e) { threw = (e as Error).message; }
ok('no rupee rate: refused', /no rupee rate/.test(threw), threw);

const now = new Date('2026-11-12T06:00:00Z');
ok('today is fresh', fresh({ date: '2026-11-12' }, now));
ok('three days old is still fine', fresh({ date: '2026-11-09' }, now));
ok('a week old is stale', !fresh({ date: '2026-11-05' }, now));
ok('no date is stale', !fresh({}, now));
ok('a malformed date is stale', !fresh({ date: '12/11/2026' }, now));

console.log(failures ? `\n${failures} failing` : '\nall passing');
if (failures) process.exit(1);
