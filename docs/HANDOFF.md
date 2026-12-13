# Handoff: 13 December 2026 (updated after the stacks session)

For a fresh Claude session picking up Sayapatri. The long build chat wrote this; a second session
the same day checked the agent stacks, installed them and fixed what broke on Windows (see
"Agent stacks" and "This machine" at the end). Read this, then `README.md`, `docs/BACKLOG.md` and
`.claude/STACKS.md`. Ask the owner before anything this note doesn't cover.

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
- Right now `prelaunch` is one commit ahead of `main` (`8531512`, the `pr-wait` Windows fix). It
  touches only `.claude/`, so going live would send no app update or function deploy. It waits for
  the owner's go like anything else.
- Pushing from the owner's Windows checkout goes as the GitHub account `default001safal`, which
  owns the repo. The repo's own `.git/config` sets `credential.https://github.com.username` to it.
  The machine's other account, `safalkhanal442`, can only read this repo, and `gh` is still signed
  in as that account. So `gh pr create` and other `gh` writes fail until the owner runs
  `gh auth login` as `default001safal`.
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

The owner's rules above beat any stack's defaults, especially around merging, pushing to main and
where handoffs live (this file, not `.mstack/`). Sources and versions are in `.claude/STACKS.md`.

| Stack | State on 13 December |
|---|---|
| tstack | Works. 10 skills in `.claude/skills`. `babysit-pr/scripts/pr-wait` carries a local Windows patch (see STACKS.md); run it as `python <path>/pr-wait`. Not yet tried on a real PR because the repo has none. |
| pstack 0.15.51 | Installed and enabled (project scope): 60 skills and 2 agents. `/pstack:setup-pstack` sets its models; not run. |
| mstack-core, mstack-dev 0.7.0 | Installed and enabled (project scope). mstack-core's guard hook runs `python3` before every Bash, Edit, Write and MCP call, so it fails and blocks nothing until `python3` is fixed (see below). |
| gstack 1.0.1 | Installed, but it is only the installer. Its start-up check reports `not-installed` until the owner runs `/gstack:gstack-setup`, which clones gstack into `~/.claude/skills/gstack` and builds its tools with Bun. |

The plugins were installed partway through the stacks session. Their skills and agents appeared
there, but no one has yet seen their hooks run (gstack's start-up check, mstack's guard), so the
first new session is the real test. Together they add about 8,000 tokens to every session
(pstack about 4,900).

## This machine (owner's Windows PC)

- `python3` is the Microsoft Store placeholder and fails. Real Python is `python` (3.13, in
  `C:\Python313`). The fix needs admin, so the owner runs it from an elevated prompt:
  `Copy-Item C:\Python313\python.exe C:\Python313\python3.exe`. Check with `python3 --version`
  before assuming it was done.
- Git, Bun 1.4.5, Node 26, `gh` 2.97 and the `claude` CLI 2.1.346 (npm global, in
  `%APPDATA%\npm`) are all on PATH. Plugins are managed with `claude plugin ...`.

## Next, in order

1. Ask whether the owner has fixed `python3`. Until then, expect a hook error on every tool call.
2. Confirm the stacks loaded: pstack's and mstack's skills should be listed. Test the mstack guard
   by feeding it a sample call on stdin, never by running a destructive command for real:
   `echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf /"}}' | python3 ~/.claude/plugins/cache/mstack/mstack-core/0.7.0/hooks/guard.py`
   should print a `deny` decision.
3. The owner runs `/gstack:gstack-setup` if they want gstack.
4. Then back to the apps: the owner said they'd dictate the rest of Discover below the second pair
   of shelves.
