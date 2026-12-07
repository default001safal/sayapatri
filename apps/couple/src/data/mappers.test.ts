// Database rows into what the screens show. From apps/couple:  npx tsx src/data/mappers.test.ts
import { groupRequests, toCelebrations, toSavedMala, toThreads, toVendor, type RequestRow, type VendorRow } from '@/data/mappers';
import { convert, money, serves, ships } from '@/data/world';
import { areasOf, askLine, countVerified, offers } from '@/data/vendors';
import { availabilityFor, freeCount } from '@/lib/availability';
import { celebrationsFor, placeOf } from '@/data/celebrations';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};
const url = (path: string) => `https://cdn/${path}`;

const vendorRow = (over: Partial<VendorRow> = {}): VendorRow => ({
  id: 'uuid-1', slug: 'garden-lawn', name: 'Garden lawn banquet', category: 'venue', area: 'Lalitpur', place: 'Jhamsikhel, Lalitpur',
  kind: 'Garden', capacity: 600, about: 'A walled garden lawn', film: null, verified_in: 'Kartik 2083', reply_minutes: 120,
  vendor_packages: [
    { id: 'p2', name: 'Classic', price: 1800, unit: 'plate', includes: ['Lawn and hall'], popular: true, sort: 1 },
    { id: 'p1', name: 'Lawn', price: 1500, unit: 'plate', includes: [], popular: false, sort: 0 },
  ],
  vendor_prices: [{ label: 'Hall booking', amount: 150000, unit: null, sort: 1 }, { label: 'Per plate', amount: 1800, unit: 'plate', sort: 0 }],
  vendor_photos: [],
  vendor_availability: [{ date_bs: '2083-11-11', status: 'booked' }],
  ...over,
});

console.log('\nVendors');
const v = toVendor(vendorRow(), url);
ok('ids are the database’s', v.id === 'uuid-1');
ok('packages come in their order', v.packages?.map((p) => p.name).join() === 'Lawn,Classic', v.packages?.map((p) => p.name));
ok('"Most booked" survives', v.packages?.[1].popular === true);
ok('prices come in their order, with units', v.prices[0].label === 'Per plate' && v.prices[0].unit === 'plate' && v.prices[1].unit === undefined, v.prices);
ok('what they said about a date is kept', v.availability['2083-11-11'] === 'booked');
ok('a vendor from the samples keeps its illustration', v.photo === 'lawn', v.photo);
ok('a vendor from the samples says which sample it is', v.sampleOf === 'garden-lawn', v.sampleOf);
ok('no uploads: no photo urls', v.photoUrls === undefined);
const real = toVendor(vendorRow({ slug: 'someone-new', vendor_photos: [{ storage_path: 'uuid-1/b.jpg', sort: 1 }, { storage_path: 'uuid-1/a.jpg', sort: 0 }] }), url);
ok('a new vendor gets the plain placeholder', typeof real.photo === 'object');
ok('their uploads come cover first', real.photoUrls?.join() === 'https://cdn/uuid-1/a.jpg,https://cdn/uuid-1/b.jpg', real.photoUrls);
ok('no packages: packages undefined, not empty', toVendor(vendorRow({ vendor_packages: [] }), url).packages === undefined);
const rated = toVendor(vendorRow({ rating: 4.7, review_count: 3 }), url);
ok('reviews: the average and how many', rated.rating === 4.7 && rated.reviewCount === 3, rated);
const unrated = toVendor(vendorRow({ rating: null, review_count: 0 }), url);
ok('no reviews yet: no rating shown', unrated.rating === undefined && unrated.reviewCount === undefined, unrated);

console.log('\nConversations');
const ME = 'me', VENDOR = 'them';
const req = (over: Partial<RequestRow>): RequestRow => ({
  id: 'r1', wedding_id: 'w', vendor_id: 'v1', mala_id: null, celebration_id: null, source: 'Garden mala', date_bs: '2083-11-16', guests: 300, status: 'waiting',
  hold_until: null, hold_reminded_at: null, vendor_nudged_at: null, family_nudged_at: null, visit_at: null, quote_amount: null, quote: null, package_id: null,
  created_at: '2026-11-08T10:00:00Z', updated_at: '2026-11-08T10:00:00Z', asked_by: null, messages: [], ...over,
});
const t1 = toThreads([
  req({ id: 'r1', messages: [
    { id: 'm2', sender_id: VENDOR, body: 'Yes, we are free', created_at: '2026-11-08T10:05:00Z', read_at: null },
    { id: 'm1', sender_id: ME, body: 'Are you free?', created_at: '2026-11-08T10:00:00Z', read_at: null },
  ] }),
], ME);
ok('one thread per vendor', Object.keys(t1.threads).join() === 'v1');
ok('messages in order, mine and theirs', t1.threads.v1.messages.map((m) => `${m.from}:${m.text}`).join('|') === 'me:Are you free?|vendor:Yes, we are free', t1.threads.v1.messages);
ok('an unread reply marks the thread unread', t1.threads.v1.unread === true);
ok('the request behind it is remembered', t1.requestIds.v1 === 'r1');

const t2 = toThreads([
  req({ id: 'old', created_at: '2026-11-01T10:00:00Z', date_bs: '2083-11-11' }),
  req({ id: 'new', created_at: '2026-11-08T10:00:00Z', status: 'held', hold_until: '2026-11-22T10:00:00Z' }),
], ME);
ok('two requests to one vendor: the newer is the conversation', t2.requestIds.v1 === 'new');
ok('a held request is a hold', t2.holds.v1?.dateKey === '2083-11-16', t2.holds);
const t3 = toThreads([req({ id: 'live' }), req({ id: 'gone', status: 'cancelled', created_at: '2026-11-09T10:00:00Z' })], ME);
ok('a later cancelled request doesn’t hide a live one', t3.requestIds.v1 === 'live', t3.requestIds);
ok('a booked request is booked', toThreads([req({ status: 'booked' })], ME).booked.v1 === '2083-11-16');

console.log('\nThe Sent list and malas');
const g = groupRequests([
  { id: 'a', date_bs: '2083-11-16', vendor_id: 'v1', source: 'Garden mala', created_at: '2026-11-08T10:00:01Z' },
  { id: 'b', date_bs: '2083-11-16', vendor_id: 'v2', source: 'Garden mala', created_at: '2026-11-08T10:00:03Z' },
  { id: 'c', date_bs: '2083-11-20', vendor_id: 'v3', source: 'Shortlist', created_at: '2026-11-08T11:00:00Z' },
]);
ok('a mala sent to two vendors is one entry', g.length === 2 && g.some((x) => x.vendorIds.length === 2), g);
ok('newest first', g[0].from === 'Shortlist');
const malaRow = { id: 'm', title: 'Garden mala', date_bs: '2083-11-16', vendor_ids: ['v1'], status: 'sent' as const, created_at: new Date().toISOString(), items: [{ category: 'venue' }] as unknown };
const m = toSavedMala(malaRow);
ok('a mala from today says Today', m.when === 'Today');
ok('its categories come from its items', m.request.categories.join() === 'venue');
ok('a mala with odd items doesn’t break', toSavedMala({ ...malaRow, created_at: '2020-01-01T00:00:00Z', vendor_ids: [], items: null }).request.categories.length === 0);

console.log('abroad');
const usV = toVendor(vendorRow({ slug: 'himal-lens', country: 'US', currency: 'USD', reach: 'abroad', ships_abroad: false, languages: ['ne', 'en'] }), url);
ok('a vendor abroad keeps country, currency, reach and languages', usV.country === 'US' && usV.currency === 'USD' && usV.reach === 'abroad' && usV.languages?.join() === 'ne,en', usV);
const npV = toVendor(vendorRow({ country: 'NP', currency: 'NPR', reach: 'local', ships_abroad: false, languages: [] }), url);
ok('a vendor at home stays plain', npV.country === undefined && npV.currency === undefined && npV.reach === undefined, npV);
ok('a Dallas vendor serves Dallas', serves({ country: 'US', area: 'Dallas–Fort Worth', reach: 'local', category: 'photo' }, 'US', 'Dallas–Fort Worth'));
ok('but not New York, unless they travel', !serves({ country: 'US', area: 'Dallas–Fort Worth', reach: 'local', category: 'photo' }, 'US', 'New York'));
ok('a vendor abroad who travels serves Kathmandu', serves({ country: 'US', area: 'Dallas–Fort Worth', reach: 'abroad', category: 'photo' }, 'NP', 'Kathmandu'));
ok('Lalitpur works a Kathmandu wedding', serves({ area: 'Lalitpur', category: 'venue' }, 'NP', 'Kathmandu'));
ok('Pokhara does not', !serves({ area: 'Pokhara', category: 'venue' }, 'NP', 'Kathmandu'));
ok('video invites work anywhere', serves({ area: 'Kathmandu', category: 'video_invites' }, 'GB', 'London'));
ok('cards that ship can be posted abroad', ships({ shipsAbroad: true, category: 'cards' }) && !ships({ shipsAbroad: true, category: 'venue' }));
ok('dollars and rupees format their own way', money(1200, 'USD') === '$1,200' && money(540000) === 'Rs\u00A05,40,000', [money(1200, 'USD'), money(540000)]);
ok('converting goes through rupees', Math.round(convert(1, 'USD', 'NPR')) === 150 && Math.round(convert(190, 'NPR', 'GBP')) === 1);
const both = celebrationsFor('both', 'Kathmandu', 'US', 'Dallas–Fort Worth');
ok('"both" is an engagement abroad and the wedding at home', both.map((c) => `${c.kind}@${c.country}`).join() === 'engagement@US,wedding@NP', both);
const kept = celebrationsFor('both', 'Pokhara', 'US', 'Dallas–Fort Worth', [{ ...both[0], dateKey: '2083-09-25' }, both[1]]);
ok('changing the plan keeps a date already set', kept[0].dateKey === '2083-09-25' && kept[1].city === 'Pokhara', kept);
ok('"abroad" is the wedding where they live', celebrationsFor('abroad', 'Kathmandu', 'GB', 'London').map((c) => `${c.kind}@${c.city}`).join() === 'wedding@London');
const place = placeOf({ celebrations: kept, activeCelebration: kept[0].id, laganDates: ['2083-11-16'], city: 'Pokhara', livesCountry: 'US', kind: 'wedding' });
ok('the engagement abroad checks its own date, in dollars', place.dates.join() === '2083-09-25' && place.currency === 'USD' && place.abroad, place);
const home = placeOf({ celebrations: kept, activeCelebration: kept[1].id, laganDates: ['2083-11-16'], city: 'Pokhara', livesCountry: 'US', kind: 'wedding' });
ok('the wedding at home checks the lagan dates, in rupees, for a couple whose money is dollars', home.dates.join() === '2083-11-16' && home.currency === 'NPR' && home.homeCurrency === 'USD', home);
console.log('\nListings nobody has claimed');
const mine = toVendor(vendorRow({ claimed: false, asks: 3 }), url);
ok('a listing nobody has claimed says so', mine.joined === false && mine.asks === 3, [mine.joined, mine.asks]);
ok('and an older row without the column counts as joined', toVendor(vendorRow(), url).joined === true);
ok('its days are unknown, never free', availabilityFor(mine, '2083-11-16') === 'pending' && freeCount(mine, ['2083-11-16', '2083-11-20']) === 0);
ok('a claimed one keeps the calendar it gave us', availabilityFor(toVendor(vendorRow(), url), '2083-11-11') === 'booked');
ok('"verified" counts only the ones who are here', countVerified([mine, toVendor(vendorRow(), url)]) === 1);
ok('the ask line says who asked, and what you did', [askLine(mine), askLine(mine, 1), askLine(mine, 2), askLine(mine, 4)].join(' | ') ===
  '3 families asked them to join | You asked them to join | You and 1 other family asked | You and 3 other families asked',
  [askLine(mine), askLine(mine, 1), askLine(mine, 2), askLine(mine, 4)]);


console.log('\nBusiness: trades, branches, spaces');
const big = toVendor(vendorRow({
  vendor_categories: [{ category: 'catering' }],
  vendor_branches: [{ area: 'Pokhara', place: 'Lakeside' }],
  vendor_spaces: [
    { name: 'Banquet', capacity: 800, space_availability: [{ date_bs: '2083-11-11', status: 'pending' }, { date_bs: '2083-11-16', status: 'booked' }] },
    { name: 'Terrace', capacity: 120, space_availability: [{ date_bs: '2083-11-11', status: 'booked' }, { date_bs: '2083-11-16', status: 'booked' }] },
  ],
  vendor_availability: [{ date_bs: '2083-11-11', status: 'booked' }, { date_bs: '2083-11-16', status: 'booked' }],
}), url);
ok('a venue that caters is found under both', offers(big, 'venue') && offers(big, 'catering') && !offers(big, 'photo'));
ok('a branch is another area it works', areasOf(big).join() === 'Lalitpur,Pokhara' && serves(big, 'NP', 'Pokhara') && !serves(v, 'NP', 'Pokhara'));
ok('a day is as open as its most open space', big.availability['2083-11-11'] === 'pending', big.availability);
ok('booked everywhere is booked', big.availability['2083-11-16'] === 'booked', big.availability);
ok('the spaces are named', big.spaces?.map((s) => s.name).join() === 'Banquet,Terrace');
ok('a day only the main calendar marked is free while a space is', toVendor(vendorRow({ vendor_spaces: [{ name: 'Lawn', capacity: null, space_availability: [] }] }), url).availability['2083-11-11'] === undefined);

const rows = toCelebrations([
  { id: 'b', kind: 'wedding', country: 'NP', city: 'Kathmandu', date_bs: null, guests: null, sort: 1 },
  { id: 'a', kind: 'engagement', country: 'US', city: 'Dallas–Fort Worth', date_bs: '2083-09-25', guests: 80, sort: 0 },
]);
ok('celebrations come back in order, with their dates', rows.map((r) => r.id).join() === 'a,b' && rows[0].dateKey === '2083-09-25' && rows[1].dateKey === undefined, rows);

console.log(failures ? `\n${failures} failing\n` : '\nall passing\n');
process.exit(failures ? 1 : 0);
