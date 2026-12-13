# Handoff: 13 December 2026

For a fresh Claude session picking up Sayapatri from the long build chat. Read this, then
`README.md`, `docs/BACKLOG.md` and `.claude/STACKS.md`. Ask the owner before anything this note
doesn't cover.

## What Sayapatri is

A marketplace for Nepali ceremonies: weddings first, then bratabandha, pasni, gufa, puja and the
rest. Two Expo apps and a Supabase backend:

- `apps/couple`: the family app ("Sayapatri"). Home is the plan, plus Discover, Mala (the AI
  planner), Inbox and Profile.
- `apps/vendor`: the business app. Today, Requests, Calendar and Business. Plans are Free ·
  निःशुल्क, Pro · व्यावसायिक, Premium · विशेष and Business · संस्था.
- `supabase/`: migrations, the `mala` and `pay` functions, and tests in `supabase/tests`.
- `site/`: the website on Vercel, with `/waitlist`, `/join` (vendor pre-enrolment), `/v/:slug`
  (vendor link page) and `/i/:slug` (invitations).

## Dates that matter

- **Pre-launch from 1 January 2027 (Poush 17):** the family waitlist and vendor pre-enrolment
  ("blueprints" that hold a founding place) open on the website.
- **Vendors open on Magh 1 (15 January).** Before then, only admins and testers can list.
- **Families open on Falgun 1 (13 February).** Before then, the family app shows the opening
  page.
- **Team preview:** seven taps on the big flower on the opening or welcome screen shows a code
  field. Codes live in `preview_codes`; the owner has one.

## How work ships

- Work on the branch `prelaunch`. To go live, fast-forward main: `git push origin origin/prelaunch:main`.
- A push to main sends an over-the-air update for `apps/**` and deploys the functions for
  `supabase/functions/**`.
- **Never push to main without the owner saying so in that conversation.**
- Before pushing, run `npx tsc --noEmit` and `npx expo lint` in each app you touched.
- After a schema change, run `npm test` in `supabase/tests` and `node gen-types.mjs`.
- To show changes, build a demo: `EXPO_PUBLIC_DEMO=1 npx expo export --platform web --output-dir <dir>`.
  Serve it and capture it with Playwright at 390×844, seeding `localStorage['sayapatri-planner']`
  (family) or `['sayapatri-business']` (vendor). Send screenshots; the owner likes to see before
  and after.
- For design changes, show mockups before building when the owner asks ("show before
  implementation"). Give two or three options when it's a judgement call.

## Rules from the owner (keep all of these)

- Migrations: Claude writes them; the owner pastes them into Supabase. Never write to the live
  database. Read-only REST with the publishable key is fine.
- Never ask for, paste or store the database password, the service-role key, the Expo token, the
  Brevo SMTP key or Firebase service-account keys. No keys in commits.
- Nepali copy is conversational, said the way people talk. Nothing formal or translated-sounding.
- The flower motif stays as it is.
- Stock and AI photos are demo only. Every crop keeps its focal point. Assets carry no metadata.
- No physical or in-person services in any plan.
- Instagram (via Metricool): never turn on the AI-generated switch; the owner does that.
- Docs in Claude Docs: don't change anything there.
- Don't run binaries downloaded from GitHub. Avoid `rm` with globs.
- Commits end with the session's attribution lines.

## Where the apps stand (all on main and live)

- **Home (family):** the dhaka weave behind the top, the greeting, a large search bar, then
  "Your wedding team" with a plan line (date and a garland of marigolds, one per vendor kind,
  bloomed when booked). Under that is a stacked deck of tiles, one kind at a time:
  - the vendor's photo leads;
  - a status pill: Not asked, Saved, Asked or Replied;
  - one fact line with glyphs, e.g. "1 free on 17 · Rs 25k+";
  - a full "See who's free" button.

  The tiles peeking behind read "Next · Mehendi" and "Then · Catering". Tapping the plan line
  opens the plan sheet. `components/home.tsx` (Checklist) and `components/planSheet.tsx`.
- **Search:** the dhaka, a large bar, and "Free on" date chips. Before typing: still to book, Ask
  Mala, Recent and Other ceremonies. While typing: kinds of vendor, vendors, then Ask Mala.
  `app/search.tsx`, `lib/recent.ts`.
- **Mala:** "Mala talks first". She opens with where the plan stands and offers only what she can
  find free that day, as tap-to-reply rows. The plan strip carries the marigolds. Teams show as a
  photo card with Swap and Ask all. `app/(tabs)/mala.tsx`.
- **Discover:** a ceremony glyph and search at the top right; the glyph opens Every ceremony in a
  sheet. Below that:
  - "के खोज्दै हुनुहुन्छ? / Find your vendors" (kinds of vendor in a card);
  - two shelves of real businesses for kinds still to book;
  - a maroon ribbon banner for an offer;
  - two more shelves;
  - then a carousel, inspiration, offers, real weddings (petal band), top rated, small things.

  `app/(tabs)/discover.tsx`, `components/discover.tsx`.
- **Next for Discover:** the owner said they'd dictate the rest of the page below the second
  pair of shelves. Ask what they want there.
- **Screen map:** an artifact with every screen of both apps strung into journeys,
  https://claude.ai/code/artifact/4b165f25-ab06-4866-87cd-5c281b87e3cf. It still shows the older
  Discover, Mala and Home tile; recapture with the demo builds when asked.

## Waiting on the owner

- Vercel env vars `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and the site address
  (`launch.site_url` defaults to sayapatri.vercel.app).
- pg_cron switched on (reminders, calendar checks, pre-launch purge).
- An SMS or WhatsApp provider; company, PAN, VAT and merchant accounts (Khalti, eSewa).
- Category champions, real vendor photos, and the 2084 saait list.

## Agent stacks

gstack, pstack and mstack (core and dev) are repo plugins and tstack's skills are in
`.claude/skills`; see `.claude/STACKS.md`. gstack needs `/gstack:gstack-setup` once, run by the
owner. The owner's rules above beat any stack's defaults, especially around merging and pushing
to main.
