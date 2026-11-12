// Writes TERMS.md, VENDOR-TERMS.md and PRIVACY.md here from the text the apps show, so the
// store listings can link to the same words. From the repo root:
//   npx -y tsx@4 docs/legal/write.ts
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as couple from '../../apps/couple/src/data/legal';
import * as vendor from '../../apps/vendor/src/data/legal';

const here = dirname(fileURLToPath(import.meta.url));
const md = (d: couple.LegalDoc) =>
  [`# Sayapatri · ${d.title}`, '', `Updated ${couple.UPDATED}`, '', ...d.sections.flatMap((s) => [`## ${s.heading}`, '', ...s.body.flatMap((p) => [p, ''])])].join('\n');

writeFileSync(join(here, 'TERMS.md'), md(couple.TERMS));
writeFileSync(join(here, 'VENDOR-TERMS.md'), md(vendor.TERMS));
writeFileSync(join(here, 'PRIVACY.md'), md(couple.PRIVACY));
console.log('wrote TERMS.md, VENDOR-TERMS.md, PRIVACY.md');
