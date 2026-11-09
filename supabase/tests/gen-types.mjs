// Writes the database's TypeScript types for both apps, from the migrations themselves: boots the
// same throwaway Postgres the tests use and reads the catalog. The Supabase CLI does this too, but
// needs Docker; this doesn't. Same shape, so supabase-js types every query and RPC.
//
//   npm run types            write apps/*/src/lib/database.types.ts
//   npm run types -- --check fail if they're out of date (CI)

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boot } from './db.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const targets = ['couple', 'vendor'].map((app) => join(here, '..', '..', 'apps', app, 'src', 'lib', 'database.types.ts'));
const check = process.argv.includes('--check');

const { client: db, stop } = await boot();
try {
  const q = async (sql, params = []) => (await db.query(sql, params)).rows;

  const enums = await q(`
    select t.typname as name, array_agg(e.enumlabel::text order by e.enumsortorder) as labels
      from pg_type t join pg_enum e on e.enumtypid = t.oid join pg_namespace n on n.oid = t.typnamespace
     where n.nspname = 'public' group by t.typname order by t.typname`);
  const enumNames = new Set(enums.map((e) => e.name));

  // A Postgres type, as TypeScript.
  const ts = (udt, isArray = false) => {
    const base = udt.replace(/^_/, '');
    const arr = isArray || udt.startsWith('_');
    let t;
    if (enumNames.has(base)) t = `Database['public']['Enums']['${base}']`;
    else if (/^(int2|int4|int8|float4|float8|numeric|oid)$/.test(base)) t = 'number';
    else if (base === 'bool') t = 'boolean';
    else if (/^(json|jsonb)$/.test(base)) t = 'Json';
    else if (base === 'void') t = 'undefined';
    else t = 'string';   // text, uuid, dates and times, tsvector
    return arr ? `${t}[]` : t;
  };

  const columns = await q(`
    select c.table_name as tbl, c.column_name as col, c.udt_name as udt, c.is_nullable = 'YES' as nullable,
           c.column_default is not null as has_default, c.is_identity = 'YES' as identity,
           c.is_generated = 'ALWAYS' as generated, c.ordinal_position as pos
      from information_schema.columns c
      join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
     where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
     order by c.table_name, c.ordinal_position`);

  const fks = await q(`
    select con.conname as name, rel.relname as tbl, ref.relname as ref_tbl,
           array(select a.attname::text from unnest(con.conkey) k join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k) as cols,
           array(select a.attname::text from unnest(con.confkey) k join pg_attribute a on a.attrelid = con.confrelid and a.attnum = k) as ref_cols,
           exists (select 1 from pg_index i where i.indrelid = con.conrelid and i.indisunique
                    and i.indkey::int2[] @> con.conkey and cardinality(con.conkey) = i.indnatts) as one_to_one
      from pg_constraint con
      join pg_class rel on rel.oid = con.conrelid join pg_namespace n on n.oid = rel.relnamespace
      join pg_class ref on ref.oid = con.confrelid join pg_namespace rn on rn.oid = ref.relnamespace
     where con.contype = 'f' and n.nspname = 'public' and rn.nspname = 'public'
     order by rel.relname, con.conname`);

  // Only functions the apps may call: granted to authenticated or anon.
  const fns = await q(`
    select p.proname as name, p.proretset as setof,
           pg_get_function_identity_arguments(p.oid) as identity,
           coalesce(p.proargnames, '{}')::text[] as argnames, coalesce(p.proargmodes::text[], '{}') as argmodes,
           array(select tt.typname::text
                   from unnest(coalesce(p.proallargtypes, p.proargtypes::oid[])) with ordinality u(t, i)
                   join pg_type tt on tt.oid = u.t order by u.i) as argudts,
           rt.typname as ret_udt, rt.typtype as ret_kind, p.pronargdefaults as ndefaults, p.pronargs as nargs
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_type rt on rt.oid = p.prorettype
     where n.nspname = 'public' and p.prokind = 'f'
       and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))
       and rt.typname <> 'trigger'
       -- not functions that belong to an extension (pgcrypto lands in public on a bare Postgres)
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
     order by p.proname`);

  const tables = [...new Set(columns.map((c) => c.tbl))];
  const rowOf = (tbl) => columns.filter((c) => c.tbl === tbl);

  let out = `// Generated from supabase/migrations by supabase/tests/gen-types.mjs. Don't edit by hand:
// change a migration, then run \`npm run types\` in supabase/tests.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: '12' };
  public: {
    Tables: {
`;
  for (const tbl of tables) {
    const cols = rowOf(tbl);
    const field = (c, mode) => {
      const t = `${ts(c.udt)}${c.nullable ? ' | null' : ''}`;
      if (mode === 'Row') return `          ${c.col}: ${t};`;
      if (c.generated) return `          ${c.col}?: never;`;
      const optional = mode === 'Update' || c.nullable || c.has_default || c.identity;
      return `          ${c.col}${optional ? '?' : ''}: ${t};`;
    };
    out += `      ${tbl}: {\n`;
    for (const mode of ['Row', 'Insert', 'Update']) out += `        ${mode}: {\n${cols.map((c) => field(c, mode)).join('\n')}\n        };\n`;
    const rels = fks.filter((f) => f.tbl === tbl);
    out += `        Relationships: [${rels.length ? '\n' + rels.map((f) => `          {\n            foreignKeyName: '${f.name}';\n            columns: [${f.cols.map((c) => `'${c}'`).join(', ')}];\n            isOneToOne: ${f.one_to_one};\n            referencedRelation: '${f.ref_tbl}';\n            referencedColumns: [${f.ref_cols.map((c) => `'${c}'`).join(', ')}];\n          },`).join('\n') + '\n        ' : ''}];\n`;
    out += `      };\n`;
  }
  out += `    };\n    Views: { [_ in never]: never };\n    Functions: {\n`;

  for (const f of fns) {
    // Arguments: the IN ones. Returns: a table's row, a TABLE(...) list, or a scalar.
    const ins = f.argnames.map((n, i) => ({ n, mode: f.argmodes[i] ?? 'i', udt: f.argudts[i] })).filter((a) => a.mode === 'i' || a.mode === 'b');
    const outs = f.argnames.map((n, i) => ({ n, mode: f.argmodes[i], udt: f.argudts[i] })).filter((a) => a.mode === 't' || a.mode === 'o');
    const firstDefault = f.nargs - f.ndefaults;
    const args = ins.length
      ? `{ ${ins.map((a, i) => `${a.n}${i >= firstDefault ? '?' : ''}: ${ts(a.udt)}`).join('; ')} }`
      : 'Record<PropertyKey, never>';
    let ret;
    if (outs.length) ret = `{ ${outs.map((o) => `${o.n}: ${ts(o.udt)} | null`).join('; ')} }[]`;
    else if (f.ret_kind === 'c' && tables.includes(f.ret_udt)) ret = `Database['public']['Tables']['${f.ret_udt}']['Row']${f.setof ? '[]' : ''}`;
    else ret = `${ts(f.ret_udt)}${f.setof ? '[]' : ''}`;
    out += `      ${f.name}: { Args: ${args}; Returns: ${ret} };\n`;
  }
  out += `    };\n    Enums: {\n${enums.map((e) => `      ${e.name}: ${e.labels.map((l) => `'${l}'`).join(' | ')};`).join('\n')}\n    };\n    CompositeTypes: { [_ in never]: never };\n  };\n};\n`;
  out += `
type PublicSchema = Database['public'];
export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row'];
export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update'];
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T];
export type Rpc<T extends keyof PublicSchema['Functions']> = PublicSchema['Functions'][T];
`;

  let stale = false;
  for (const file of targets) {
    let current = '';
    try { current = readFileSync(file, 'utf8'); } catch {}
    if (current === out) continue;
    if (check) { stale = true; console.error(`Out of date: ${file}`); }
    else { writeFileSync(file, out); console.log(`wrote ${file}`); }
  }
  if (check && stale) { console.error('Run `npm run types` in supabase/tests and commit the result.'); process.exitCode = 1; }
  else if (check) console.log('Database types are up to date.');
} finally {
  await stop();
}
