// Vercel runs this before publishing site/: it writes config.js from two environment variables, so
// the project address and its publishable key never sit in the repository.
//   SUPABASE_URL                  https://<project>.supabase.co
//   SUPABASE_PUBLISHABLE_KEY      the publishable (anon) key, safe in a browser
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const config = { url: process.env.SUPABASE_URL ?? '', key: process.env.SUPABASE_PUBLISHABLE_KEY ?? '' };
if (!config.url || !config.key) console.warn('site: SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY is missing; vendor links and invitations will say so');
writeFileSync(join(here, 'config.js'), `window.SAYAPATRI = ${JSON.stringify(config)};\n`);
console.log('site: wrote config.js');
