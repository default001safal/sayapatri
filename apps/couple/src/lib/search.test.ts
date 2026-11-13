// What search finds, and in what order, over the sample vendors. Run: npx tsx src/lib/search.test.ts
import { SAMPLE_VENDORS } from '@/data/vendors';
import { distance, searchVendors, wordMatch } from '@/lib/search';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

// Kathmandu valley couple: the vendors who'd serve them.
const here = SAMPLE_VENDORS.filter((v) => (v.country ?? 'NP') === 'NP');
const find = (q: string) => searchVendors(here, q, () => 0);
const cats = (q: string) => find(q).groups.map((g) => g.category);
const names = (q: string) => find(q).groups.flatMap((g) => g.hits.map((h) => h.vendor.name));

ok('distance: one swap', distance('fotograpehr', 'fotographer') === 1);
ok('distance: f for ph is two', distance('fotographer', 'photographer') === 2);
ok('plural is the same word', wordMatch('photographers', 'photographer') === 1);
ok('the start of a word, while typing', wordMatch('phot', 'photographer') === 0.6);
ok('never the middle of a word', wordMatch('car', 'scar') === 0);

ok('"photographer": photo and video', cats('photographer')[0] === 'photo', cats('photographer'));
ok('"photographers" too', cats('photographers')[0] === 'photo');
ok('"fotographer" is a near miss of photographer', cats('fotographer')[0] === 'photo' && find('fotographer').nearMisses, find('fotographer'));
ok('"mehndi" and "mehendi" both', cats('mehndi')[0] === 'mehendi' && cats('mehendi')[0] === 'mehendi');
ok('"car" is not cards: wedding cars, none listed yet', !cats('car').includes('cards') && find('car').missing.includes('transport'), find('car'));
ok('"card" is cards', cats('card')[0] === 'cards', cats('card'));
ok('"party palace": venues', cats('party palace')[0] === 'venue', cats('party palace'));
ok('"lawn": the garden lawn first, by name', names('lawn')[0] === 'Garden lawn banquet', names('lawn'));
ok('"himal": vendors named Himal first', names('himal')[0].startsWith('Himal'), names('himal'));
ok('"फोटो" (Nepali) finds photographers', cats('फोटो')[0] === 'photo', cats('फोटो'));
ok('"dj": nobody yet, and it says so', find('dj').groups.length === 0 && find('dj').missing.includes('dj'), find('dj'));
ok('"tent" is not content creators', !cats('tent').includes('reels'), cats('tent'));
ok('"bhaktapur": vendors there', find('bhaktapur').groups.length > 0 && find('bhaktapur').groups.every((g) => g.hits.every((h) => h.vendor.area === 'Bhaktapur')));
ok('"xyzzy": nothing', find('xyzzy').groups.length === 0 && !find('xyzzy').missing.length);
ok('"फोटोग्राफर" (Nepali) finds photographers', cats('फोटोग्राफर')[0] === 'photo', cats('फोटोग्राफर'));
ok('"पण्डित" and "पंडित" both find pandits', cats('पण्डित')[0] === 'pandit' && cats('पंडित')[0] === 'pandit');
ok('"bhoj" and "भोज" find caterers', cats('bhoj').includes('catering') && cats('भोज').includes('catering'));
ok('"wedding photographer": filler words don\'t narrow it', names('wedding photographer').length === names('photographer').length, names('wedding photographer'));
ok('"newari": from what vendors say about themselves', names('newari').includes('Heritage courtyard'), names('newari'));
ok('"car" doesn\'t find a venue for its parking', !cats('car').includes('venue'), cats('car'));
ok('"hindi": vendors who speak it', searchVendors(SAMPLE_VENDORS, 'hindi', () => 0).groups.flatMap((g) => g.hits).some((h) => h.vendor.name === 'Sabina Bridal Studio'));
ok('free on more lagan dates first, among equals', (() => {
  const r = searchVendors(here, 'photographer', (v) => (v.name === 'Patan light studio' ? 3 : 1)).groups[0].hits;
  return r[0].vendor.name === 'Patan light studio';
})());

console.log(failures ? `\n${failures} failing` : '\nall passing');
if (failures) process.exit(1);
