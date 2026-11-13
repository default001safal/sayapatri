// Mala on the phone: budgets, reviews. Run: npx tsx src/lib/mala.test.ts
import { allVendors } from '@/data/vendors';
import { budgetNote, buildPackage, readBudget, readPrompt, reviewScore } from '@/lib/mala';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

ok('"under 10 lakh"', readBudget('Everything under 10 lakh')?.amount === 1_000_000);
ok('"15 lakhs"', readBudget('photo and makeup, 15 lakhs total')?.amount === 1_500_000);
ok('"1.5 lakh"', readBudget('decor for 1.5 lakh')?.amount === 150_000);
ok('"१० लाख"', readBudget('सबै १० लाख भित्र')?.amount === 1_000_000);
ok('"Rs 8,00,000"', readBudget('within Rs 8,00,000')?.amount === 800_000);
ok('"$20k" abroad is in their dollars', JSON.stringify(readBudget('a team for $20k', 'USD')) === '{"amount":20000,"currency":"USD"}');
ok('"300 guests" is not money', readBudget('garden wedding for 300 guests') === undefined);

const dates = ['2083-11-11', '2083-11-16', '2083-11-20'];
const all = readPrompt('Everything for Falgun 16.', dates, []);
const full = buildPackage(all, 300);
const tight = readPrompt('Everything for Falgun 16, under 10 lakh.', dates, []);
const fitted = buildPackage(tight, 300);
ok('a budget brings the total down', fitted.total < full.total, { full: full.total, fitted: fitted.total });
ok('same kinds of vendor, just cheaper ones', fitted.items.length === full.items.length);
ok('says how it went against the budget', Boolean(budgetNote(fitted, tight)));
ok('no budget, no note', budgetNote(full, all) === undefined);

const reviewed = allVendors().find((v) => (v.reviewCount ?? 0) > 0)!;
ok('reviews lift a vendor above one with none', reviewScore(reviewed) > reviewScore({ ...reviewed, rating: undefined, reviewCount: 0 }));
ok('one five-star review doesn’t beat many at 4.8', reviewScore({ ...reviewed, rating: 5, reviewCount: 1 }) < reviewScore({ ...reviewed, rating: 4.8, reviewCount: 40 }));

console.log(failures ? `\n${failures} failing` : '\nall passing');
if (failures) process.exit(1);
