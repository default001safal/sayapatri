// Database rows into what the screens show. From apps/couple:  npx tsx src/data/mappers.test.ts
import { groupRequests, toSavedMala, toThreads, toVendor, type RequestRow, type VendorRow } from '@/data/mappers';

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
ok('no uploads: no photo urls', v.photoUrls === undefined);
const real = toVendor(vendorRow({ slug: 'someone-new', vendor_photos: [{ storage_path: 'uuid-1/b.jpg', sort: 1 }, { storage_path: 'uuid-1/a.jpg', sort: 0 }] }), url);
ok('a new vendor gets the plain placeholder', typeof real.photo === 'object');
ok('their uploads come cover first', real.photoUrls?.join() === 'https://cdn/uuid-1/a.jpg,https://cdn/uuid-1/b.jpg', real.photoUrls);
ok('no packages: packages undefined, not empty', toVendor(vendorRow({ vendor_packages: [] }), url).packages === undefined);

console.log('\nConversations');
const ME = 'me', VENDOR = 'them';
const req = (over: Partial<RequestRow>): RequestRow => ({
  id: 'r1', wedding_id: 'w', vendor_id: 'v1', mala_id: null, source: 'Garden mala', date_bs: '2083-11-16', guests: 300, status: 'waiting',
  hold_until: null, hold_reminded_at: null, visit_at: null, quote_amount: null, quote: null, package_id: null,
  created_at: '2026-11-08T10:00:00Z', updated_at: '2026-11-08T10:00:00Z', messages: [], ...over,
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

console.log(failures ? `\n${failures} failing\n` : '\nall passing\n');
process.exit(failures ? 1 : 0);
