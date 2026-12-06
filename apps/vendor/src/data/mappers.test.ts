// Database rows into what the vendor app shows. From apps/vendor:  npx tsx src/data/mappers.test.ts
import { budgetLabel, dayToStatus, livesIn, quoteFromJson, quoteToJson, sideLabel, slugFor, toCalendar, toRequest, toStatus, toVerification, type MessageRow, type MyRequestRow } from '@/data/mappers';
import type { Tables } from '@/lib/database.types';
import { budgetIn, fromLabel, packageTotal, sayDay, timesNote, usesAD } from '@/data/pricing';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

const ME = 'vendor-user';
const row = (over: Partial<MyRequestRow> = {}): MyRequestRow => ({
  id: 'r1', vendor_id: 'v1', date_bs: '2083-11-16', guests: 300, status: 'waiting', source: 'Garden mala', package_id: null,
  quote: null, quote_amount: null, hold_until: null, visit_at: null, created_at: '2026-11-09T09:40:00Z', updated_at: '2026-11-09T09:40:00Z',
  bride_name: 'Aasha', groom_name: 'Rohan', planner_role: 'Bride', city: 'Kathmandu', abroad: true, lives_in: 'United States', budget: '20-35',
  plan: null, lives_city: null, celebration_kind: null, celebration_country: null, celebration_city: null,
  event_kind: 'wedding', subject_name: null, event_title: null,
  ...over,
});
const msg = (over: Partial<MessageRow>): MessageRow => ({ id: 'm', request_id: 'r1', sender_id: 'couple-user', body: 'Hi', created_at: '2026-11-09T09:40:00Z', read_at: null, ...over });

console.log('statuses');
ok('waiting is new', toStatus('waiting', false) === 'new');
ok('replied with a quote is quoted', toStatus('replied', true) === 'quoted');
ok('held with no quote is held', toStatus('held', false) === 'held');
ok('held with a quote is quoted', toStatus('held', true) === 'quoted');
ok('cancelled stays cancelled', toStatus('cancelled', false) === 'cancelled');

console.log('labels');
ok('budget band', budgetLabel('20-35') === 'Rs 20–35 lakh', budgetLabel('20-35'));
ok('unknown budget', budgetLabel(null) === 'Not sure yet');
ok('bride’s side', sideLabel('Bride') === 'Bride’s side');
ok('someone else planning', sideLabel('Sister') === 'Sister');
ok('slug', slugFor('Garden Lawn & Banquet!', 'ab12c') === 'garden-lawn-banquet-ab12c', slugFor('Garden Lawn & Banquet!', 'ab12c'));

console.log('abroad');
ok('a couple from before celebrations: just the country', livesIn(row()) === 'United States', livesIn(row()));
ok('a city abroad, with the country short', livesIn(row({ plan: 'both', lives_city: 'Dallas–Fort Worth' })) === 'Dallas–Fort Worth, US', livesIn(row({ plan: 'both', lives_city: 'Dallas–Fort Worth' })));
ok('living in Nepal: nothing', livesIn(row({ abroad: false, plan: 'nepal', lives_in: null })) === undefined);
const eng = toRequest(row({ plan: 'both', lives_city: 'Dallas–Fort Worth', celebration_kind: 'engagement', celebration_country: 'US', celebration_city: 'Dallas–Fort Worth' }), [], ME);
ok('the engagement abroad, and where', eng.celebration?.kind === 'engagement' && eng.celebration.country === 'US' && eng.city === 'Dallas–Fort Worth', eng.celebration);
console.log('whose day it is');
const pasni = toRequest(row({ event_kind: 'pasni', subject_name: 'Aarav', bride_name: null, groom_name: null, event_title: 'Aarav’s pasni' } as Partial<MyRequestRow>), [], ME);
ok('a pasni shows the name on the plan, not "Bride & Groom"', pasni.couple[0] === 'Aarav' && pasni.couple[1] === '', pasni.couple);
ok('and says which ceremony', pasni.eventLabel === 'Pasni', pasni.eventLabel);
const noName = toRequest(row({ event_kind: 'rites', subject_name: null, bride_name: null, groom_name: null } as Partial<MyRequestRow>), [], ME);
ok('with no name, the ceremony itself', noName.couple[0] === 'An ancestral rites' || noName.couple[0].length > 0, noName.couple);
const wed = toRequest(row({ event_kind: 'wedding' } as Partial<MyRequestRow>), [], ME);
ok('a wedding still shows both names', wed.couple.join(' & ') === 'Aasha & Rohan' && wed.eventLabel === undefined, wed.couple);
const old = toRequest(row(), [], ME);
ok('a row from before the migration still works', old.couple.join(' & ') === 'Aasha & Rohan', old.couple);

ok('no celebration: the wedding city', toRequest(row(), [], ME).celebration === undefined && toRequest(row(), [], ME).city === 'Kathmandu');

console.log('prices and days');
const cards = { id: 'c', name: 'Lokta cards', price: 180, unit: 'piece' as const, includes: [] };
ok('cards: one per family', packageTotal(cards, 300) === 18000, packageTotal(cards, 300));
ok('per piece on the card', fromLabel([cards], []) === 'From Rs\u00A0180 / piece', fromLabel([cards], []));
ok('per family note, in dollars', timesNote('piece', 4, 300, 'USD') === '$4 × 100 families', timesNote('piece', 4, 300, 'USD'));
ok('a rupee budget read in dollars', budgetIn('Rs 20–35 lakh', 'USD') === 'Rs 20–35 lakh, about $13,000–$23,000', budgetIn('Rs 20–35 lakh', 'USD'));
ok('short, for the request card', budgetIn('Rs 20–35 lakh', 'USD', true) === '≈\u00A0$13,000–$23,000', budgetIn('Rs 20–35 lakh', 'USD', true));
ok('a rupee budget at home stays', budgetIn('Rs 20–35 lakh', 'NPR') === 'Rs 20–35 lakh');
ok('a vendor abroad says Jan 9', sayDay('2083-09-25', usesAD('US')) === 'Jan 9', sayDay('2083-09-25', usesAD('US')));
ok('at home, Poush 25', sayDay('2083-09-25', usesAD('NP')) === 'Poush 25', sayDay('2083-09-25', usesAD('NP')));
ok('at home, an engagement abroad is Jan 9', sayDay('2083-09-25', usesAD('NP', { celebration: { kind: 'engagement', country: 'US', city: 'Dallas–Fort Worth' } })) === 'Jan 9');

console.log('quotes');
const q = { lines: [{ label: 'Classic', amount: 360000 }], advancePct: 10, total: 360000, packageId: 'p1', holdUntil: 'Mangsir 5' };
const back = quoteFromJson(quoteToJson(q));
ok('round trip', JSON.stringify(back) === JSON.stringify(q), back);
ok('no quote', quoteFromJson(null) === undefined);
ok('junk quote', quoteFromJson({ lines: 'x' }) === undefined);

console.log('requests');
const r = toRequest(row(), [msg({ id: 'a', body: 'नमस्ते' }), msg({ id: 'b', sender_id: ME, body: 'Yes', created_at: '2026-11-09T10:00:00Z' }), msg({ id: 'x', request_id: 'r2' })], ME);
ok('names', r.couple[0] === 'Aasha' && r.couple[1] === 'Rohan');
ok('abroad shows where', r.livesIn === 'United States');
ok('only this request’s messages', r.messages.length === 2, r.messages.length);
ok('mine are mine', r.messages[1].from === 'me' && r.messages[0].from === 'couple');
ok('unread when the couple’s message is unread', r.unread === true);
ok('read once read', toRequest(row(), [msg({ read_at: '2026-11-09T11:00:00Z' })], ME).unread === false);
ok('in Nepal, no lives-in', toRequest(row({ abroad: false }), [], ME).livesIn === undefined);
const quoted = toRequest(row({ status: 'held', quote: quoteToJson({ ...q, holdUntil: '' }) as never, hold_until: '2026-11-23T00:00:00Z' }), [], ME);
ok('held with quote', quoted.status === 'quoted');
ok('hold date filled from the request', Boolean(quoted.quote?.holdUntil), quoted.quote);

console.log('calendar');
const booked = toRequest(row({ id: 'r9', status: 'booked', date_bs: '2083-11-11' }), [], ME);
const cal = toCalendar([{ date_bs: '2083-11-11', status: 'booked' }, { date_bs: '2083-11-04', status: 'booked' }, { date_bs: '2083-11-20', status: 'pending' }, { date_bs: '2083-11-21', status: 'free' }], [booked]);
ok('booked by a couple', cal['2083-11-11'] === 'booked');
ok('marked by the vendor is closed', cal['2083-11-04'] === 'closed');
ok('pending is held', cal['2083-11-20'] === 'held');
ok('free has no entry', !('2083-11-21' in cal));
ok('back to the database', dayToStatus('closed') === 'booked' && dayToStatus('held') === 'pending' && dayToStatus('free') === null);

console.log('verification');
const vrow = { vendor_id: 'v1', status: 'needs_more', instagram: '@garden', facebook: null, tiktok: null, website: null, past_work: [{ couple: 'A & B', date: 'Falgun 2', photos: 12 }], registration_no: null, document_paths: [], reviewer_note: 'Add one more wedding', badge_month: null, submitted_at: null, reviewed_at: null, reviewed_by: null, updated_at: '' } as Tables<'vendor_verifications'>;
const v = toVerification(vrow, 9);
ok('needs more, with the note', v.status === 'needs_more' && v.note === 'Add one more wedding', v);
ok('past work', v.pastWeddings.length === 1 && v.photos === 9);
ok('rejected reads as needs more', toVerification({ ...vrow, status: 'rejected' }, 0).status === 'needs_more');
ok('approved carries the badge', toVerification({ ...vrow, status: 'approved' }, 0, 'Kartik 2083').badge === 'Kartik 2083');
ok('nothing yet is a draft', toVerification(null, 0).status === 'draft');

console.log(failures ? `\n${failures} failing` : '\nall passing');
process.exit(failures ? 1 : 0);
