// Everything in Mala for vendors that doesn't need the network: who may use what, the checks on
// what the model sends back, and the drafts made by rules. From the repo root:
//   npx -y tsx supabase/functions/mala-vendor/vendor.test.ts
import {
  allowed, amountsIn, bookedIn, captionByRules, check, clean, messagesFor, onlyKnownAmounts, planNow, replyByRules, reportByRules, setupByRules, validateCaption,
  validateReply, validateReport, validateSetup, type ReplyInput,
} from './tasks.ts';
import { readFileSync } from 'node:fs';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

// ---------- Plans ----------
ok('setup is free for everyone', allowed('setup', 'free'));
ok('reply drafts need Pro', !allowed('reply', 'free') && allowed('reply', 'pro') && allowed('reply', 'premium'));
ok('report and caption need Premium', !allowed('report', 'pro') && allowed('caption', 'premium'));
ok('Business has everything Premium has', allowed('report', 'business') && allowed('caption', 'business') && allowed('reply', 'business'));
ok('a plan past its end is Free', planNow('premium', '2027-07-16', '2027-07-17') === 'free');
ok('a plan on its last day still counts', planNow('premium', '2027-07-17', '2027-07-17') === 'premium');

// ---------- Cleaning ----------
ok('amounts in words', [...amountsIn('Rs 1,200 per plate, 1.5 lakh for 100 guests, २ लाख, 50 hajar, 35k')].join() === '1200,150000,100,200000,50000,35000', [...amountsIn('Rs 1,200 per plate, 1.5 lakh for 100 guests, २ लाख, 50 hajar, 35k')]);
ok('phone numbers, links and emails go', clean('Call 9801234567 or see www.x.com, mail a@b.com. Open 7 days.') === 'Call or see mail Open 7 days.', clean('Call 9801234567 or see www.x.com, mail a@b.com. Open 7 days.'));
ok('a known amount passes', onlyKnownAmounts('Our Classic is Rs 1,200 a plate', new Set([1200])));
ok('an invented amount fails', !onlyKnownAmounts('Our Classic is Rs 1,500 a plate', new Set([1200])));
ok('a year is not a price', onlyKnownAmounts('See you on Falgun 12, 2083', new Set()));

// ---------- Setup ----------
const words = 'Biha ra pasni ko catering, Bhaktapur. 100 jana bhanda mathi 1,200 per plate, Newari bhoj 1,500. Falgun 12 ra 19 booked cha.';
const set = validateSetup(
  { about_en: 'Newari catering in Bhaktapur. Call 9801234567.', about_ne: 'भक्तपुरको नेवारी भोज।', category: 'catering', events: ['wedding', 'pasni', 'moon'],
    packages: [{ name: 'Everyday', price: 1200, unit: 'plate', includes: ['Dal bhat'] }, { name: 'Newari bhoj', price: 1500, unit: 'plate' }, { name: 'Royal', price: 2500, unit: 'plate' }],
    booked: [{ month: 'Falgun', day: 12 }, { month: 'Falgun', day: 19 }, { month: 'Nowhere', day: 3 }], missing: ['How many guests at most?'] },
  { text: words, category: 'catering' },
);
ok('setup keeps the vendor’s prices', set.packages[0].price === 1200 && set.packages[1].price === 1500);
ok('setup drops a price they never gave', set.packages[2].price === 0 && set.packages[2].needs_price);
ok('setup drops a phone number from the page', !/980/.test(set.about_en), set.about_en);
ok('setup keeps only real ceremonies', set.events.join() === 'wedding,pasni');
ok('setup reads booked days', set.booked.length === 2 && set.booked[0].month === 11 && set.booked[1].day === 19, set.booked);
ok('an empty page fails the check', check('setup', {}, { text: words }) === null);
const rules = setupByRules({ text: words, category: 'catering' });
ok('rules find the ceremonies', rules.events.includes('wedding') && rules.events.includes('pasni'), rules.events);
ok('rules make a package from the first price', rules.packages[0]?.price === 1200 && rules.packages[0].unit === 'plate', rules.packages);
ok('rules read the booked days', bookedIn(words).length === 2);
ok('Nepali words read as Nepali', setupByRules({ text: 'हामी भक्तपुरमा बिहे र पास्नीको भोज गर्छौँ। प्रति प्लेट १२०० रुपैयाँ।' }).about_ne.length > 0);
ok('Nepali digits are prices too', setupByRules({ text: 'प्रति प्लेट १२०० रुपैयाँ' }).packages[0]?.price === 1200);

// ---------- Reply drafts ----------
const ask: ReplyInput = {
  business: { name: 'Bhaktapur Bhoj', category: 'catering' },
  request: { ceremony: 'Pasni', date: 'Falgun 12, 2083', guests: 80, budget: 'Rs 1–2 lakh', free: true, messages: [{ from: 'couple', text: 'Are you free on Falgun 12 for 80 guests?' }] },
  packages: [{ id: 'p1', name: 'Everyday', price: 1200, unit: 'plate' }, { id: 'p2', name: 'Newari bhoj', price: 1500, unit: 'plate' }],
  prices: [],
};
ok('a reply with a real price passes', validateReply({ text: 'Namaste! We’re free on Falgun 12. Our Everyday menu is Rs 1,200 a plate, so Rs 96,000 for 80 guests.', package_id: 'p1' }, ask)?.package_id === 'p1');
ok('a reply with an invented price is thrown out', validateReply({ text: 'Our special is Rs 999 a plate.' }, ask) === null);
ok('a package that isn’t theirs is dropped', validateReply({ text: 'Namaste! We’re free.', package_id: 'p9' }, ask)?.package_id === undefined);
const en = replyByRules(ask, 'en');
ok('the rules reply quotes their cheapest package', en.text.includes('Rs 1,200 a plate') && en.package_id === 'p1', en.text);
ok('the rules reply says the day is free', en.text.includes('free that day'));
ok('the Nepali reply is in Nepali', /धन्यवाद/.test(replyByRules(ask, 'ne').text));
ok('a rules reply passes its own check', validateReply(en, ask) !== null);

// ---------- Report ----------
const month = { stats: { views: 120, saves: 14, requests: 6, replied: 4, booked: 2 }, photos: 5, packages: 1, days: 30 };
ok('a report with the real numbers passes', validateReport({ summary: '120 families viewed your page and 6 asked.', tips: ['Reply faster.'] }, month) !== null);
ok('a report with made-up numbers fails', validateReport({ summary: '450 families viewed your page.' }, month) === null);
const r = reportByRules(month, 'en');
ok('the rules report says the numbers', r.summary.includes('120 families') && r.summary.includes('booked 2'), r.summary);
ok('it says to reply to everyone when some are unanswered', r.tips[0].startsWith('Reply to every request'));
ok('at most three tips', r.tips.length <= 3);

// ---------- Caption ----------
const biz = { name: 'Bhaktapur Bhoj', category: 'catering', area: 'Bhaktapur', about: 'Newari feasts for every ceremony. Cooked fresh on the day.', events: ['wedding', 'pasni'], packages: [{ name: 'Everyday', price: 1200, unit: 'plate' }] };
const c = captionByRules(biz, 'en');
ok('the caption names the business and ceremonies', c.caption.includes('Bhaktapur Bhoj') && c.caption.includes('weddings or pasni'), c.caption);
ok('the caption has hashtags', c.hashtags.includes('#Sayapatri') && c.hashtags.includes('#Bhaktapur'), c.hashtags);
ok('a caption with an invented price fails', validateCaption({ caption: 'From Rs 900 a plate!' }, biz) === null);
ok('bad hashtags are dropped', validateCaption({ caption: 'Newari feasts.', hashtags: ['#ok', 'not a tag', '#also_fine'] }, biz)?.hashtags.join() === '#ok,#also_fine');

// ---------- Prompt ----------
const m = messagesFor('setup', 'en', { text: words });
ok('the prompt forbids inventing facts', m[0].content.includes('Never invent prices'));
ok('the prompt asks for natural Nepali', m[0].content.includes('Never translate English word for word'));

// ---------- The vendor app's copy, used by demo builds ----------
const here = new URL('.', import.meta.url);
const copy = readFileSync(new URL('../../../apps/vendor/src/lib/mala-rules.ts', here), 'utf8').split('\n').slice(3).join('\n');
ok('the vendor app’s copy matches (cp tasks.ts there after a change)', copy === readFileSync(new URL('tasks.ts', here), 'utf8'));

console.log(failures ? `\n${failures} failing\n` : '\nall passing\n');
process.exit(failures ? 1 : 0);
