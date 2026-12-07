// Mala for vendors, on the device. From apps/vendor:  npx tsx src/lib/mala.test.ts
import { nextDate, replyLang } from './mala-util';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

const today = { year: 2083, month: 9, day: 20 };
ok('a later month is this year', nextDate(11, 12, today) === '2083-11-12', nextDate(11, 12, today));
ok('an earlier month is next year', nextDate(3, 5, today) === '2084-03-05', nextDate(3, 5, today));
ok('a day that doesn’t exist is dropped', nextDate(11, 32, today) === null);
ok('a Nepali message gets a Nepali reply', replyLang('फागुन १२ मा खाली हुनुहुन्छ?') === 'ne');
ok('an English one gets English', replyLang('Are you free on Falgun 12?') === 'en');

console.log(failures ? `\n${failures} failing\n` : '\nall passing\n');
process.exit(failures ? 1 : 0);
