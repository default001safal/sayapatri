// Writes the legal text the apps show to the two places outside the apps that need it:
//   docs/legal/*.md  for reading in the repo
//   site/*.html      the public website (sayapatri on Vercel): home, privacy, terms, account deletion
// So the store listings, Google sign-in and the apps all say the same words. From the repo root:
//   npx -y tsx@4 docs/legal/write.ts
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as couple from '../../apps/couple/src/data/legal';
import * as vendor from '../../apps/vendor/src/data/legal';

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, '../../site');

// ---------- Markdown ----------

const md = (d: couple.LegalDoc) =>
  [`# Sayapatri · ${d.title}`, '', `Updated ${couple.UPDATED}`, '', ...d.sections.flatMap((s) => [`## ${s.heading}`, '', ...s.body.flatMap((p) => [p, ''])])].join('\n');

writeFileSync(join(here, 'TERMS.md'), md(couple.TERMS));
writeFileSync(join(here, 'VENDOR-TERMS.md'), md(vendor.TERMS));
writeFileSync(join(here, 'PRIVACY.md'), md(couple.PRIVACY));

// ---------- The website ----------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const FONTS =
  'https://fonts.googleapis.com/css2?family=Eczar:wght@600&family=Figtree:wght@400;600;700&family=Fraunces:opsz,wght@9..144,600&family=Mukta:wght@500&display=swap';

function page(o: { path: string; title: string; description: string; body: string }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
<meta property="og:image" content="/icon.png">
<meta name="theme-color" content="#F7F2EA">
<link rel="icon" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="/"><img src="/icon.png" alt="" width="36" height="36">Sayapatri</a>
  <nav class="nav" aria-label="Site">
    <a href="/#vendors" class="wide">For vendors</a>
    <a href="/privacy"${o.path === 'privacy' ? ' aria-current="page"' : ''}>Privacy</a>
    <a href="/terms"${o.path === 'terms' ? ' aria-current="page"' : ''}>Terms</a>
  </nav>
</div></header>
<main>
${o.body}
</main>
<footer class="foot"><div class="wrap">
  <span>© ${new Date().getFullYear()} Sayapatri · Questions? Use Help and feedback in the app.</span>
  <nav aria-label="Legal">
    <a href="/privacy">Privacy policy</a>
    <a href="/terms">Terms for families</a>
    <a href="/vendor-terms">Terms for vendors</a>
    <a href="/delete-account">Delete your account</a>
  </nav>
</div></footer>
</body>
</html>
`;
}

function legalPage(path: string, d: couple.LegalDoc, title: string) {
  const body = `<article class="wrap narrow doc">
  <h1>${esc(title)}</h1>
  <p class="ne-title" lang="ne">${esc(d.ne)}</p>
  <p class="updated">Updated ${esc(couple.UPDATED)}</p>
  <div class="summary"><ul>${d.summary.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>
${d.sections.map((s) => `  <h2>${esc(s.heading)}</h2>\n${s.body.map((p) => `  <p>${esc(p)}</p>`).join('\n')}`).join('\n')}
</article>`;
  writeFileSync(join(site, `${path}.html`), page({ path, title: `${title} · Sayapatri`, description: d.summary[0], body }));
}

legalPage('privacy', couple.PRIVACY, 'Privacy policy');
legalPage('terms', couple.TERMS, 'Terms for families');
legalPage('vendor-terms', vendor.TERMS, 'Terms for vendors');

// Google Play asks for a page that says how to delete an account, reachable without the app.
const keeping = couple.PRIVACY.sections.find((s) => s.heading === 'How long we keep it')!;
writeFileSync(
  join(site, 'delete-account.html'),
  page({
    path: 'delete-account',
    title: 'Delete your account · Sayapatri',
    description: 'How to delete your Sayapatri account, and what happens to your details.',
    body: `<article class="wrap narrow doc">
  <h1>Delete your account</h1>
  <p class="ne-title" lang="ne">खाता मेटाउने</p>
  <p class="updated">For Sayapatri and Sayapatri for vendors</p>
  <h2>From the app</h2>
  <ol class="steps">
    <li>Open Sayapatri (or Sayapatri for vendors) and go to <strong>Settings</strong>.</li>
    <li>Tap <strong>Delete my account</strong>, and confirm.</li>
  </ol>
  <p class="note">It happens straight away. There’s no waiting period, and it can’t be undone.</p>
  <h2>Lost your phone, or deleted the app?</h2>
  <p>Install it again and sign in the way you did before: the same email, Google account or phone number brings your account back. Then delete it from Settings. If you can’t sign in, write to us from Help and feedback in the app, from any account, and say which email or number it was.</p>
  <h2>What’s deleted, and what’s kept</h2>
${keeping.body.map((p) => `  <p>${esc(p)}</p>`).join('\n')}
  <p>The full details are in our <a href="/privacy">privacy policy</a>.</p>
</article>`,
  }),
);

writeFileSync(
  join(site, 'index.html'),
  page({
    path: 'home',
    title: 'Sayapatri · Every ceremony, free on your saait',
    description:
      'A pasni, a bratabandha, a wedding, a housewarming, a puja: Sayapatri finds the venues, photographers, caterers, pandits and everyone else who is free on the saait your pandit gave you, in Nepal and for Nepali families abroad.',
    body: `<div class="wrap">
  <section class="hero">
    <div>
      <p class="eyebrow" lang="ne">साइत देखि सम्झना सम्म</p>
      <h1>Every ceremony, planned the same way.</h1>
      <p class="lead">A pasni, a bratabandha, a wedding, a housewarming, a birthday, a puja, the rites for someone who has gone. Your pandit gives you the saait; Sayapatri shows you the venues, photographers, caterers, pandits and everyone else who’s actually free on it, so you only talk to people who can come.</p>
      <div class="actions">
        <span class="pill quiet">Coming soon to Google Play</span>
        <a class="pill solid" href="#vendors">I’m a vendor</a>
      </div>
    </div>
    <div class="hero-art"><img src="/icon.png" alt="The Sayapatri flower" width="250" height="250"></div>
  </section>

  <section class="cards" aria-label="What Sayapatri does">
    <div class="card"><span class="ne" lang="ne">साइतबाट सुरु</span><h2>Start from your saait</h2><p>Add the days your pandit gave you. Every vendor shows whether they’re free on each one, before you ask.</p></div>
    <div class="card"><span class="ne" lang="ne">मालालाई सोध्नुहोस्</span><h2>Ask Mala</h2><p>Say what you want, like “a pasni at home for 80” or “a garden wedding for 300”, and Mala strings a whole team that’s free that day, with prices.</p></div>
    <div class="card"><span class="ne" lang="ne">च्याटमै बुकिङ</span><h2>Book in the chat</h2><p>Ask, hold a date, get a quote and confirm in one conversation. Every vendor is checked by us before families see them.</p></div>
  </section>

  <p class="abroad"><strong>Planning from abroad?</strong> Plan the ceremony where you live and the big one back home, with Nepali vendors in both places, in one app.</p>

  <section class="band" id="vendors">
    <div>
      <h2>Sayapatri for vendors</h2>
      <p>Families find you by the days you’re free, and by the ceremonies you work — a pasni, a bratabandha, a wedding, a puja. Answer requests, hold dates, send quotes and fill your calendar from your phone. It’s free for vendors.</p>
    </div>
    <span class="pill quiet">Coming soon to Google Play</span>
  </section>
</div>`,
  }),
);

console.log('wrote docs/legal/*.md and site/*.html');
