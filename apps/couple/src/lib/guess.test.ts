// Guessing the ceremony from what someone browses. Run: npx tsx src/lib/guess.test.ts
import { NO_SIGNALS, noteCat, noteKind, noteStory, guess, type Signals } from '@/lib/guess';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};
const label = (k: string) => ({ pasni: 'Pasni', wedding: 'Wedding', bratabandha: 'Bratabandha', puja: 'Puja' })[k] ?? k;
const many = (s: Signals, f: (s: Signals) => Signals, n: number) => Array.from({ length: n }).reduce<Signals>((acc) => f(acc), s);

ok('nothing yet, no guess', guess(NO_SIGNALS, label) === undefined);
ok('one look is not enough', guess(noteKind(NO_SIGNALS, 'pasni'), label) === undefined);
const pasni = many(NO_SIGNALS, (s) => noteKind(s, 'pasni'), 2);
ok('two pasni pages: pasni', guess(pasni, label)?.kind === 'pasni', guess(pasni, label));
ok('and says why', /reading about pasnis/.test(guess(pasni, label)?.why ?? ''), guess(pasni, label)?.why);
ok('a choice beats everything', guess({ ...pasni, picked: 'wedding' }, label)?.kind === 'wedding');
ok('a choice is marked chosen', guess({ ...NO_SIGNALS, picked: 'puja' }, label)?.chosen === true);
ok('"something else" is never suggested', guess({ ...NO_SIGNALS, picked: 'other' }, label) === undefined);

// Pandits are at every ceremony, so looking at them says nothing.
ok('pandits alone say nothing', guess(many(NO_SIGNALS, (s) => noteCat(s, 'pandit'), 9), label) === undefined);
const mehendi = many(NO_SIGNALS, (s) => noteCat(s, 'mehendi'), 3);
ok('mehendi artists mean a wedding', guess(mehendi, label)?.kind === 'wedding', guess(mehendi, label));
ok('in vendor words', /wedding vendors/.test(guess(mehendi, label)?.why ?? ''));

// Two ceremonies neck and neck: no guess.
const both = noteKind(noteKind(pasni, 'bratabandha'), 'bratabandha');
ok('a tie is not a guess', guess(both, label) === undefined, guess(both, label));
const ahead = noteKind(noteKind(both, 'pasni'), 'pasni');
ok('clearly ahead wins', guess(ahead, label)?.kind === 'pasni', guess(ahead, label));
ok('stories count a little', guess(many(NO_SIGNALS, (s) => noteStory(s, 'puja'), 3), label)?.kind === 'puja');

if (failures) {
  console.log(`\n${failures} failed`);
  process.exit(1);
}
console.log('\nall passed');
