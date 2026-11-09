// Runs every migration in supabase/migrations on a throwaway Postgres, then every *.test.mjs here.
// Each test runs in its own transaction and is rolled back, so tests can't leak into each other.
//
//   cd supabase/tests && npm install && npm test
//
// A test file exports an array of [name, async (t) => {}]. `t` has:
//   t.q(sql, params)            as the database owner (sets up rows, bypasses RLS)
//   t.as(uid, sql, params)      as a signed-in user; uid null = signed out
//   t.fails(uid, sql, params, /message/)   expects that to be refused
//   t.eq(actual, expected, what)

import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boot } from './db.mjs';

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0, passed = 0;
const filter = process.argv[2];

const { client, stop } = await boot().catch((err) => { console.error(`\n${err.message}\n`); process.exit(1); });
try {
  console.log('All migrations applied.\n');

  const tests = readdirSync(here).filter((f) => f.endsWith('.test.mjs')).sort();
  for (const file of tests) {
    const suite = (await import(join(here, file))).default;
    console.log(file.replace('.test.mjs', ''));
    for (const [name, fn] of suite) {
      if (filter && !name.includes(filter) && !file.includes(filter)) continue;
      await client.query('begin');
      const as = async (uid, sql, params = []) => {
        await client.query('savepoint s');
        try {
          await client.query(uid ? `select test.as_user('${uid}')` : 'select test.as_anon()');
          const res = await client.query(sql, params);
          await client.query('reset role');
          await client.query('release savepoint s');
          return res.rows;
        } catch (err) {
          await client.query('rollback to savepoint s');
          await client.query('reset role');
          throw err;
        }
      };
      const t = {
        q: async (sql, params = []) => (await client.query(sql, params)).rows,
        as,
        fails: async (uid, sql, params, pattern) => {
          try {
            const rows = await as(uid, sql, params);
            // An update or delete that RLS hides affects no rows rather than erroring.
            if (/^\s*(update|delete)/i.test(sql) && rows.length === 0 && !pattern) return;
            throw new Error(`expected this to be refused, but it ran: ${sql.slice(0, 80)}`);
          } catch (err) {
            if (err.message.startsWith('expected this to be refused')) throw err;
            if (pattern && !pattern.test(err.message)) throw new Error(`refused, but with "${err.message}", not ${pattern}`);
          }
        },
        eq: (actual, expected, what = 'value') => {
          const a = JSON.stringify(actual), e = JSON.stringify(expected);
          if (a !== e) throw new Error(`${what}: expected ${e}, got ${a}`);
        },
      };
      try {
        await fn(t);
        passed++;
        console.log(`    ok  ${name}`);
      } catch (err) {
        failed++;
        console.log(`  FAIL  ${name}\n        ${err.message}`);
      } finally {
        await client.query('rollback');
      }
    }
  }
} finally {
  await stop();
}

console.log(`\n${passed} passing${failed ? `, ${failed} failing` : ''}`);
if (failed) process.exitCode = 1;
