// Discover's rows: what shows, what hides, and in what order. Run: npx tsx src/data/discover.test.ts
import { buildDiscover, MIN_ROW, offerPrice, offerTag, type DiscoverInput } from '@/data/discover';
import { allVendors, getVendor, type Vendor } from '@/data/vendors';
import { placeOf } from '@/data/celebrations';
import { getEvent, type EventKind } from '@/data/events';
import { WEDDING_ONLY } from '@/data/photo-rules';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

const dates = ['2083-11-11', '2083-11-16', '2083-11-20'];
const place = placeOf({ celebrations: [], laganDates: dates, city: 'Kathmandu', livesCountry: 'NP', kind: 'wedding' });
const base: DiscoverInput = { all: allVendors(), place, guests: 300, needs: [], booked: {}, today: '2083-08-07', week: 0, kind: 'wedding' };
const d = buildDiscover(base);

ok('offers show', d.offers.length >= MIN_ROW, d.offers.length);
ok('an offer that ended last year never shows', !d.offers.some((o) => o.offer.id === 'o7'));
ok('every offer shown is free on one of the dates', d.offers.every((o) => o.free > 0));
ok('the offers poster names the lagan month', d.collections[0]?.title.startsWith('Falgun offers'), d.collections[0]?.title);
ok('one package per vendor', new Set(d.packages.map((p) => p.vendor.id)).size === d.packages.length);
ok('rows never show fewer than three', [d.offers, d.packages].every((r) => r.length === 0 || r.length >= MIN_ROW));
ok('real weddings have three of their vendors here', d.stories.every((x) => x.vendors.length >= MIN_ROW));

// After Poush ends, the Poush offers are gone.
const later = buildDiscover({ ...base, today: '2083-10-01' });
ok('Poush offers drop off once Poush is over', !later.offers.some((o) => o.offer.endsOn < '2083-10-01'), later.offers.map((o) => o.offer.id));

// 10% off Rs 1,800 a plate is Rs 1,620; Rs 5,000 off Rs 45,000 is Rs 40,000.
const lawn = getVendor('garden-lawn') as Vendor;
ok('10% off a plate', offerPrice({ id: 'x', vendorId: lawn.id, kind: 'percent', value: 10, what: '', endsOn: '2083-10-30' }, lawn.packages?.find((p) => p.id === 'classic'))?.now === 1620);
const tag = offerTag({ id: 'x', vendorId: lawn.id, kind: 'amount', value: 5000, what: '', endsOn: '2083-10-30' }, lawn);
ok('the tag reads in rupees', tag.replace(/\s/g, ' ') === 'Rs 5,000 off', tag);

// Booking a venue sends venue packages and the venue spotlight away.
const booked = buildDiscover({ ...base, booked: { 'garden-lawn': '2083-11-16' } });
ok('no venue packages once a venue is booked', !booked.packages.some((p) => p.vendor.category === 'venue'), booked.packages.map((p) => p.vendor.id));
ok('no venue spotlight once a venue is booked', booked.spotlight?.category.id !== 'venue');
ok('venue offers move to the back', booked.offers.length === 0 || booked.offers[booked.offers.length - 1]?.vendor.category === 'venue' || !booked.offers.some((o) => o.vendor.category === 'venue'));

// Still to book: makeup only. Makeup comes first wherever it can.
const makeup = buildDiscover({ ...base, needs: ['makeup'] });
ok('makeup offers first', makeup.offers[0]?.vendor.category === 'makeup', makeup.offers[0]?.vendor.id);
ok('makeup first in top rated', makeup.topRated[0]?.category.id === 'makeup', makeup.topRated.map((g) => g.category.id));

// In the live app the samples come from the database with new ids; their offers still follow them.
const seeded = allVendors().map((v) => ({ ...v, id: `uuid-${v.id}`, sampleOf: v.id }));
const live = buildDiscover({ ...base, all: seeded });
ok('seeded samples keep their offers in the live app', live.offers.length === d.offers.length, live.offers.length);
ok('and their real weddings', live.stories.length === d.stories.length);
const realOnly = buildDiscover({ ...base, all: seeded.map((v) => ({ ...v, sampleOf: undefined })) });
ok('real vendors never pick up sample offers', realOnly.offers.length === 0 && realOnly.stories.length === 0);

// Every other ceremony: nothing on Discover talks about a wedding or shows one.
const WEDDING_WORDS = /\b(lagan|bride|bridal|mandap|mehendi|pre-wedding|wedding|janti|sangeet|doli|reception)\b/i;
for (const kind of ['pasni', 'bratabandha', 'housewarming', 'birthday', 'puja', 'rites', 'other'] as EventKind[]) {
  const spec = getEvent(kind);
  const p = placeOf({ celebrations: [], laganDates: dates, city: 'Kathmandu', livesCountry: 'NP', kind });
  const x = buildDiscover({ ...base, place: p, kind, guests: 80 });
  const text = [
    ...x.collections.flatMap((c) => [c.eyebrow, c.title, c.sub, c.cta]),
    ...x.offers.map((o) => o.offer.what),
    ...x.packages.flatMap((k) => [k.pkg.name, ...(k.pkg.includes ?? [])]),
    x.spotlight?.title ?? '',
    x.spotlight?.sub ?? '',
  ];
  const bad = text.filter((t) => WEDDING_WORDS.test(t));
  ok(`${kind}: no wedding words`, bad.length === 0, bad);
  const art = x.collections.map((c) => c.art).filter((a) => a && (WEDDING_ONLY as readonly string[]).includes(a));
  ok(`${kind}: no wedding pictures on the posters`, art.length === 0, art);
  ok(`${kind}: at least one poster`, x.collections.length >= 1, x.collections.length);
  const firstNeed = spec.needs.find((id) => x.bubbles.some((b) => b.category.id === id));
  ok(`${kind}: the first bubble is what it needs first`, !firstNeed || x.bubbles[0]?.category.id === firstNeed, x.bubbles.map((b) => b.category.id));
  ok(`${kind}: only offers made for it`, x.offers.every((o) => !o.offer.kinds || o.offer.kinds.includes(kind)), x.offers.map((o) => o.offer.id));
}
ok('a wedding keeps its lagan words', d.collections.some((c) => /lagan|Lagan/.test(`${c.eyebrow} ${c.title}`)), d.collections.map((c) => c.title));

if (failures) {
  console.log(`\n${failures} failed`);
  process.exit(1);
}
console.log('\nall passed');
