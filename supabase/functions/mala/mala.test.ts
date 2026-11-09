// Exercises everything in the Mala function that doesn't need the network: the pricing, the
// checks on what the model sends back, and the fallback. From the repo root:  npx -y tsx supabase/functions/mala/mala.test.ts
import { priceFor, rupees } from './pricing.ts';
import { buildMala, cleanReply } from './validate.ts';
import { fallbackReply } from './fallback.ts';
import { parseJson } from './model.ts';
import { findDate, label } from './dates.ts';
import type { Candidate, Wedding } from './types.ts';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

const vendor = (p: Partial<Candidate> & Pick<Candidate, 'id' | 'name' | 'category'>): Candidate => ({
  area: 'Kathmandu', from_amount: 0, packages: [], prices: [], ...p,
});

const CANDIDATES: Candidate[] = [
  vendor({ id: 'garden-lawn', name: 'Garden lawn banquet', category: 'venue', area: 'Lalitpur', kind: 'Garden', capacity: 600, from_amount: 450000,
    packages: [
      { id: 'lawn', name: 'Lawn', price: 1500, unit: 'plate' },
      { id: 'classic', name: 'Classic', price: 1800, unit: 'plate', popular: true },
      { id: 'royal', name: 'Royal', price: 2400, unit: 'plate' },
    ] }),
  vendor({ id: 'riverside', name: 'Riverside party palace', category: 'venue', kind: 'Party palace', capacity: 900, from_amount: 450000,
    prices: [{ label: 'Per plate', amount: 1500, unit: 'plate' }, { label: 'Hall booking', amount: 120000 }] }),
  vendor({ id: 'frames-sujan', name: 'Frames by Sujan', category: 'photo', area: 'Lalitpur', from_amount: 95000,
    prices: [{ label: 'Per day', amount: 47500, unit: 'day' }] }),
  vendor({ id: 'himal-films', name: 'Himal wedding films', category: 'photo', from_amount: 144000,
    prices: [{ label: 'Per day', amount: 72000, unit: 'day' }, { label: 'Same-day edit', amount: 25000 }] }),
  vendor({ id: 'bridal-makeup', name: 'Rupa bridal studio', category: 'makeup', from_amount: 29000,
    prices: [{ label: 'Bridal look', amount: 29000 }, { label: 'Family, per person', amount: 4000, unit: 'person' }] }),
  vendor({ id: 'mandap-floral', name: 'Mandap floral decor', category: 'decor', area: 'Lalitpur', from_amount: 60000,
    prices: [{ label: 'Simple mandap + stage', amount: 180000 }, { label: 'Venue florals', amount: 60000 }] }),
];

const WEDDING: Wedding = {
  id: 'w1', city: 'Kathmandu', guests: 300, budget: '20-35',
  needs: ['venue', 'photo', 'makeup', 'decor'],
  lagan: [
    { date_bs: '2083-11-11', label: 'Falgun 11' },
    { date_bs: '2083-11-16', label: 'Falgun 16' },
    { date_bs: '2083-11-20', label: 'Falgun 20' },
  ],
};

console.log('\nPricing — must match the couple app exactly');
const classic = priceFor(CANDIDATES[0], 300);
ok('a plate package multiplies by guests', classic.amount === 540000, classic.amount);
ok('and says how it got there', classic.detail === 'Classic · 300 guests × Rs 1,800', classic.detail);
ok('"Most booked" wins when no package is asked for', classic.packageName === 'Classic', classic.packageName);
ok('an asked-for package is used', priceFor(CANDIDATES[0], 300, 'royal').amount === 720000);
ok('a plate price with no packages still multiplies', priceFor(CANDIDATES[1], 300).amount === 450000);
ok('photo is two days', priceFor(CANDIDATES[2], 300).amount === 95000);
ok('makeup is the bride plus four', priceFor(CANDIDATES[4], 300).amount === 45000);
ok('rupees group the Indian way', rupees(540000) === '5,40,000', rupees(540000));

console.log('\nThe model is never trusted');
const mala = buildMala({
  title: 'Garden mala', date_bs: '2083-11-16',
  reply: 'I found you a lovely team for **Rs 9,35,000** total!',
  picks: [
    { category: 'venue', vendor_id: 'garden-lawn', package_id: 'classic', why: 'A walled garden lawn' },
    { category: 'venue', vendor_id: 'riverside' },                 // a second venue
    { category: 'photo', vendor_id: 'does-not-exist' },            // invented
    { category: 'photo', vendor_id: 'frames-sujan' },
    { category: 'makeup', vendor_id: 'bridal-makeup', package_id: 'classic' },  // another vendor's package
    { category: 'catering', vendor_id: 'mandap-floral' },          // not a category they need
  ],
  follow_ups: ['Try Falgun 20', 'Cheaper decor', 'A', 'B'],
}, CANDIDATES, WEDDING, '2083-11-16');

ok('an invented vendor is dropped', !mala.items.some((i) => i.vendor_id === 'does-not-exist'));
ok('only one vendor per category', mala.items.filter((i) => i.category === 'venue').length === 1);
ok('the first pick in a category wins', mala.items[0].vendor_id === 'garden-lawn');
ok('a package from another vendor is ignored', mala.items.find((i) => i.category === 'makeup')?.package_id === null);
ok('a category they never asked for is dropped', !mala.items.some((i) => i.category === 'catering'));
ok('a pick is filed under the vendor\'s real category, not the one claimed', mala.items.map((i) => i.category).join() === 'venue,photo,makeup,decor', mala.items.map((i) => i.category));
ok('the total is ours, not the model\'s', mala.total === 540000 + 95000 + 45000 + 180000, mala.total);
ok('rupees in the reply are taken out', !/9,35,000/.test(mala.reply), mala.reply);
ok('markdown is taken out', !/\*\*/.test(mala.reply));
ok('at most three follow-ups', mala.follow_ups.length === 3);
const thin = buildMala({ date_bs: '2083-11-16', picks: [{ category: 'venue', vendor_id: 'garden-lawn' }] },
  CANDIDATES.filter((c) => c.category !== 'decor'), WEDDING, '2083-11-16');
ok('a category with nobody free is said out loud', thin.notes.some((n) => /decor/i.test(n)), thin.notes);

const offDate = buildMala({ date_bs: '2084-01-01', picks: [{ category: 'venue', vendor_id: 'garden-lawn' }] }, CANDIDATES, WEDDING, '2083-11-20');
ok('a date the model invented is ignored', offDate.date_bs === '2083-11-20', offDate.date_bs);
const otherLagan = buildMala({ date_bs: '2083-11-11', picks: [{ category: 'venue', vendor_id: 'garden-lawn' }] }, CANDIDATES, WEDDING, '2083-11-16');
ok('even another of their own dates is ignored — candidates were drawn for one day', otherLagan.date_bs === '2083-11-16', otherLagan.date_bs);

const dear = buildMala({ date_bs: '2083-11-16', picks: [
  { category: 'venue', vendor_id: 'garden-lawn', package_id: 'royal' },
  { category: 'photo', vendor_id: 'himal-films' },
  { category: 'makeup', vendor_id: 'bridal-makeup' },
  { category: 'decor', vendor_id: 'mandap-floral' },
] }, CANDIDATES, { ...WEDDING, budget: 'u10' }, '2083-11-16');
ok('over budget is flagged', dear.notes.some((n) => /over your budget/.test(n)), dear.notes);

ok('a reply with no text still says something', buildMala({}, CANDIDATES, WEDDING, '2083-11-16').reply.length > 0);
ok('an empty reply object gives no items', buildMala({}, CANDIDATES, WEDDING, '2083-11-16').items.length === 0);
ok('prose around rupees survives', cleanReply('It comes to Rs 5,40,000 in all.') === 'It comes to the amount below in all.', cleanReply('It comes to Rs 5,40,000 in all.'));

console.log('\nThe fallback, when the model is no help');
const fb = fallbackReply(WEDDING, CANDIDATES, 'a garden wedding, cinematic film', '2083-11-16');
const fbMala = buildMala(fb, CANDIDATES, WEDDING, '2083-11-16', 'fallback');
ok('it reads "garden" out of the prompt', fb.title === 'Garden mala', fb.title);
ok('it picks the garden venue', fbMala.items[0]?.vendor_id === 'garden-lawn');
ok('it fills every category it can', fbMala.items.length === 4, fbMala.items.map((i) => i.category));
ok('it offers another lagan date', fb.follow_ups?.[0] === 'Try Falgun 11', fb.follow_ups);
ok('with nobody free it says so', /could not find anyone/.test(fallbackReply(WEDDING, [], 'anything', '2083-11-16').reply ?? ''));

console.log('\nOdds and ends');
ok('fenced JSON parses', parseJson<{ a: number }>('```json\n{"a":1}\n```').a === 1);
ok('JSON with chatter around it parses', parseJson<{ a: number }>('Sure!\n{"a":2}\nHope that helps').a === 2);
ok('a date key reads as a label', label('2083-11-16') === 'Falgun 16', label('2083-11-16'));
ok('"Falgun 20" is found in a sentence', findDate('try falgun 20 instead', WEDDING.lagan.map((d) => d.date_bs)) === '2083-11-20');
ok('a bare "the 11th" is found', findDate('what about the 11th?', WEDDING.lagan.map((d) => d.date_bs)) === '2083-11-11');
ok('no date named means no guess', findDate('something cheaper please', WEDDING.lagan.map((d) => d.date_bs)) === undefined);

console.log(failures ? `\n${failures} failing\n` : '\nall passing\n');
process.exit(failures ? 1 : 0);
