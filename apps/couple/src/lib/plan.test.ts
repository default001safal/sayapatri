// Where a plan stands. Run: npx tsx src/lib/plan.test.ts
import { countdown, daysUntil, nextStep, partsOf } from '@/lib/plan';
import { getVendor } from '@/data/vendors';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

// Falgun 3, 2083 is Monday 15 February 2027: 71 days after Sunday 6 December 2026.
const today = new Date(2026, 11, 6, 21, 30);
ok('days to Falgun 3', daysUntil('2083-11-03', today) === 71, daysUntil('2083-11-03', today));
ok('counted from midnight, not the hour', daysUntil('2083-11-03', new Date(2026, 11, 6, 0, 5)) === 71);
ok('reads as days to go', countdown('2083-11-03', today) === '71 days to go', countdown('2083-11-03', today));
ok('a past day has no countdown', countdown('2083-01-01', today) === undefined);

const msg = (from: string) => ({ from });
const thread = (vendorId: string, unread: boolean, last = 'vendor') => ({ vendorId, unread, time: '', messages: [msg('me'), msg(last)] });
const parts = partsOf({
  needs: ['pandit', 'venue', 'catering', 'photo'],
  booked: { 'garden-lawn': '2083-11-16' },
  threads: { 'vedic-pandit': thread('vedic-pandit', true), 'newari-feast': thread('newari-feast', false, 'me') },
  shortlist: ['candid-cinematic', 'garden-lawn'],
  vendorOf: getVendor,
});
ok('one part per need, in order', parts.map((p) => p.category).join() === 'pandit,venue,catering,photo', parts.map((p) => p.category));
ok('booked beats saved', parts[1]?.stage === 'booked', parts[1]);
ok('a reply waiting is marked', parts[0]?.stage === 'asked' && parts[0]?.replied === true, parts[0]);
ok('our own last word is not a reply', parts[2]?.stage === 'asked' && !parts[2]?.replied, parts[2]);
ok('saved only', parts[3]?.stage === 'shortlisted', parts[3]);

ok('no dates: add them first', nextStep(parts, false).kind === 'dates');
const n = nextStep(parts, true);
ok('a reply comes before booking', n.kind === 'reply' && n.vendorId === 'vedic-pandit', n);
const quiet = partsOf({ needs: ['pandit', 'venue'], booked: {}, threads: {}, shortlist: [], vendorOf: getVendor });
const q = nextStep(quiet, true);
ok('then the first thing not started', q.kind === 'book' && q.category === 'pandit', q);
const all = partsOf({ needs: ['venue'], booked: { 'garden-lawn': '2083-11-16' }, threads: {}, shortlist: [], vendorOf: getVendor });
ok('all booked: done', nextStep(all, true).kind === 'done');
ok('kinds the ceremony does not need are left out', partsOf({ needs: ['pandit'], booked: { 'garden-lawn': '2083-11-16' }, threads: {}, shortlist: [], vendorOf: getVendor })[0]?.stage === 'open');

if (failures) {
  console.log(`\n${failures} failed`);
  process.exit(1);
}
console.log('\nall passed');
