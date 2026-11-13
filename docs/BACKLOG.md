# What's left

An audit of the whole thing as it stands, written after reading the code and probing the live
project. Items have ids so we can talk about them: **A3**, **C7**. Roughly ordered by how much
they hurt.

Checked against the project `rfkuqjxmykgimcszmleo` on 8 Nov 2026: all five migrations applied,
the `mala` function deployed, 17 sample vendors loaded, both storage buckets present.

## Status — 9 Nov 2026

**Done in code** (live once the three new migrations are pushed and both functions redeployed):
A2 · A3 · A4 · A5 · A6 (both apps) · B1–B5 · B7–B12 · C1–C6 · C8 · C9 (vendor side) · D3 · D4 ·
D6 · D7 · E1 (needs an EAS project id) · E3 · E4 · E5 (RLS tests in CI) · F2 · F3 · G3 · G4 ·
G8 (dist/ was already ignored).

**Waiting on you:** A1 (SMS provider), D1/D2 (payments), D8 (real vendors), E2 (store
listings), E6 (staging project), E7 (Pro plan), F1 (redeploy `mala`), F6 (OpenRouter cap).

**Still open:** C7 · D10 · E8 · F4 · F5 · F7 · G1 · G6 · G7 (B6, C10, D5, D9, G2 and G5 done 12 Nov).

## Search, Mala and payments — 13 Nov 2026

**Done in code** (live once `20261116000000_mala_reviews` and `20261116000100_payments` are applied
and `mala` and `pay` are deployed):
- **Search** reads Nepali script and romanized words ("फोटोग्राफर", "पंडित", "bhoj", "gaadi"),
  ignores filler ("a wedding photographer in Pokhara"), and searches what vendors say about
  themselves, their languages and packages ("Newari", "drone", "Hindi").
- **Mala** prefers well-reviewed vendors (ratings pulled toward 4 while there are few reviews) and can
  say why; the best reviewed two per category always reach her candidate list.
- **Budgets** ("under 10 lakh", "$20k", "१० लाख") are read on the phone too: the mala trades down
  until it fits, and says how it went.
- **F4** Swaps, saves and sends on a server mala are written back, so they survive a reload.
- **F5** Mala streams: the app hears how many vendors are free, then her reply as she writes it.
- **D1 (started)** Advances by Khalti or eSewa, or marked received by the vendor; off until switched
  on (README › Paying the advance). Payouts to vendors are a ledger, paid by hand.

**Open:** search in the database once a place has a few thousand vendors (the phone does it today);
refunds; payouts screen for admins; Stripe for couples abroad.

## Launch prep — 12 Nov 2026

**Done in code** (live once `20261115000000_launch_prep` is applied and `rates` is deployed with
its daily schedule; see the README):
- **D8 · Getting real vendors in.** Admins add a hidden listing (vendor app › Review vendors ›
  Invite vendors, or many at once with `import_listings()` in the SQL editor) and send the owner
  a code. The owner taps "I have an invite code", signs in, and the listing is theirs; it goes
  live after review like any other. Codes are single-use, last 60 days, and wrong guesses are
  limited to ten an hour.
- **D5 · Reviews.** The couple on a booking can review it once, from the day after the wedding
  (Profile › wedding team, or the chat). They're asked the morning after. The vendor replies once,
  in public. Average and count show on the listing; admins can hide abuse.
- **D9 · Analytics.** Both apps log steps of the journey (no names, numbers or messages) against a
  random device id; `funnel('couple' | 'vendor', since, until)` shows how many got how far.
  Events are deleted after about a year.
- **H6 · Rates.** The `rates` function refreshes `fx_rates` daily from a free feed. A rate more
  than 15% from yesterday's is refused and logged.
- **B6** `owner_id` can't be read by anyone but Sayapatri; the vendor app asks `my_vendor_id()`.
- **G2** Sign-up never fails over the profile; both apps make a missing one on load.
- **G5** A vendor couples have written to can't be deleted, only archived (`archive_vendor`),
  which also answers their open requests. Deleting a vendor's account archives the listing too.
- **H7** The review queue shows the country.
- **C10** Plain-language terms (one for each side) and one privacy policy, in both apps and in
  `docs/legal/` for the store listings. **Have a lawyer in Nepal read them.**
- **Help reaches a person.** "Chat" and "Call" in Help used to show a toast and go nowhere. They
  now land in a queue (vendor app › Review vendors › Help) with the number to call back.
- `seed.sql` refuses to run on a database that already has accounts or vendors.

**Waiting on you:** a support email for the store listings and the terms (E2); whether "Sayapatri
doesn't charge vendors today" in the vendor terms is how you want to say it (D2); the 17 sample
vendors on the live project (archive or delete them once real ones are in).

## Abroad and new categories — 9 Nov 2026

**Done in code** (live once `20261114000000_categories` and `20261114000100_abroad` are applied
and `mala` is redeployed): celebrations in more than one place (H1), vendors abroad with their own
currency, reach and shipping (H2), 27 categories with per-piece pricing (H3), Mala planning one
celebration at a time (H4), the vendor app's Where step, Gregorian calendar and money (H5).

**Open:**
**H6, H7** done 12 Nov (above).
**H8 · Metros.** Places abroad are a fixed list of metros per country in `data/world.ts` (both
apps). A city not on it can't be picked yet; the app says we're adding them city by city.
**H9 · Weather abroad.** The weather pill uses the sample per-city table (C7); it shows a pin, not
a temperature, for places abroad.
**H10 · Couples' budgets are rupee bands.** Vendors abroad see the dollar range beside them, but a
couple abroad still picks a band in lakh. Bands in their own money would read better.

---

## A · Blockers — nothing works for a real person until these are done

**A1 · Phone sign-in is switched off.** The project reports `"phone": false` in its auth
settings, and no SMS provider is configured. Both apps call `signInWithOtp({ phone })`, so it
fails for everyone. Nobody can sign in, which means nothing else in this document can be tested
by a real user. Needs a provider (Twilio reaches +977 at roughly 5–8¢ a message; a local
aggregator like Sparrow is far cheaper but wants a registered Nepali company) and the toggle in
Auth → Providers.

**A2 · The failure is silent.** `lib/auth.ts` does `if (error) return { ok: true, demo: true }`,
so a real outage looks exactly like success: the app accepts any six digits and carries on with
nobody signed in. Demo mode should be an explicit build-time flag, never a catch block.

**A3 · The apps have no idea whether anyone is signed in.** The gate in `app/_layout.tsx` is
`onboarded`, a boolean held in memory. A couple with a valid session is sent back to Welcome
after a reload, and a device with no session can sit inside the app. Nothing reads
`supabase.auth.getSession()` or listens to `onAuthStateChange`.

**A4 · Nothing is persisted.** Both zustand stores start from their sample state every launch.
Names, lagan dates, shortlist, chats and bookings are gone on reload. Only the Supabase session
survives, and nothing reads it (A3).

**A5 · Sign-out doesn't clear anything.** `signOut()` sets `onboarded: false` and leaves the
couple's names, phone number, dates, shortlist and conversations in memory for whoever opens the
app next.

**A6 · Nothing in either app reads the database.** The schema is good and entirely unused: the
only Supabase calls in the codebase are `signInWithOtp`, `verifyOtp` and `signOut`. Vendors,
availability, prices, packages, requests, chats, holds, bookings and malas all come from
`src/data/vendors.ts` and the stores. This is the single biggest piece of work left.

---

## B · Correctness and security in the database

**B1 · Two couples can book the same vendor on the same day.** `bookings` is unique on
`request_id` only. Nothing stops two confirmed bookings for one vendor and date; the trigger just
overwrites `vendor_availability`. Needs a unique partial index on the vendor and date of
confirmed bookings, and the insert should take the date in the same statement.

**B2 · Holds are decorative.** `requests.hold_until_bs` is a text label. Nothing enforces it,
nothing expires it, and nothing stops another couple booking a held date. The marketing says
"nobody else can book it meanwhile", so the database should make that true: a hold row with an
expiry, honoured by B1's constraint, released by a scheduled job (D6).

**B3 · Either side can write any column on a request.** The update policy checks *who* is
touching the row, not *what* they change. A couple can set their own request to `booked`, write a
`quote`, or change `quote_amount`; a vendor can change the guest count. Needs either column-level
triggers or, better, small `security definer` functions for each transition — `send_quote`,
`hold_date`, `accept_quote` — with the table locked down.

**B4 · The other party can rewrite your messages.** The "mark read" update policy is
`using (can_see_request(request_id))` with no restriction on columns, so a vendor can edit a
couple's message body, and the other way round. Only `read_at` should be writable, and only by the
recipient.

**B5 · Draft vendors leak.** `vendor_prices`, `vendor_packages` and `vendor_availability` are all
`for select using (true)`, so prices and calendars of vendors who haven't published yet are
readable by anyone with the publishable key. Should be gated on the parent vendor being published
or owned by the caller.

**B6 · `owner_id` is exposed.** The `vendors` select policy returns every column, including the
owner's user id. Harmless today, a correlation handle later. Use a view or drop the column from
the public shape.

**B7 · Availability for an unknown date is invented.** `lib/availability.ts` hashes the vendor id
and date to make up `free` / `booked` / `pending` for any date a vendor hasn't set. Fine for a
prototype, dangerous the moment a real couple believes it. The database rule should be "free
unless the vendor said otherwise" (`vendor_free_on`, already written for Mala) and the app should
use it.

**B8 · No `updated_at` anywhere.** Only `requests` has the column, and only the booking trigger
writes it. Without it there's no "what changed since" for sync, caching or support.

**B9 · Storage buckets accept anything.** Neither `vendor-photos` nor `vendor-docs` restricts MIME
type or size. A vendor can upload a 20 MB video as a "photo". Set `allowed_mime_types` and
`file_size_limit` per bucket, and resize on upload.

**B10 · No rate limits.** Nothing stops a script creating thousands of requests or messages. Mala
has a per-couple daily cap; the rest doesn't.

**B11 · No audit trail.** Verification approval changes a vendor's public standing and there's no
record of who did it or when, beyond `reviewed_by` on the current row.

**B12 · Saait dates live in TypeScript.** `lib/saait.ts` is duplicated in both apps. When 2084's
patro is published that's an app-store release in two places, and a couple on an old build sees
the wrong dates. Belongs in a table, fetched and cached.

---

## C · The apps still run on sample data

Each of these is a `SAMPLE` comment in the code today.

**C1 · Vendors** — `apps/couple/src/data/vendors.ts`, 17 invented businesses with invented prices.
**C2 · Chats** — `lib/replies.ts` in *both* apps writes the other side's replies on the device.
**C3 · Verification** — `lib/review.ts` approves the vendor after a five-second timer.
**C4 · Vendor photos** — kept as local file URIs; nothing is uploaded to `vendor-photos`.
**C5 · Mala** — the tab builds malas from on-device rules; the edge function is never called.
**C6 · Search** — `search.tsx` filters the in-memory array; no query reaches Postgres.
**C7 · Weather** — `data/places.ts` has a hardcoded temperature per city.
**C8 · Vendor stats** — "views" and "reply time" on the vendor Today screen are made up.
**C9 · Venue visit slots** — the chat's visit sheet invents the available times.
**C10 · Terms and privacy** — `onboarding/index.tsx` shows placeholder summaries.

---

## D · Modules that don't exist yet

**D1 · Payments.** `bookings.advance_paid_at` is a column nobody writes. No payments table, no
Khalti or eSewa integration, no webhook, no receipts. Decide first whether money moves through
Sayapatri at launch at all — recording the advance and letting vendors collect it themselves
removes this from the critical path entirely.

**D2 · The revenue model has no schema.** Vendors are supposed to pay a fee when a booking
happens. Nothing records what a vendor owes, what's been invoiced, or what's been paid.

**D3 · Push notifications.** No device-token table, no sender, and `expo-notifications` isn't even
a dependency. "A vendor replied to you" currently reaches nobody. Expo's push service is the
cheap path; it still needs Apple and Google accounts.

**D4 · Admin.** Approving a verification means writing SQL by hand. Needs a small reviewer
screen: the queue, the submitted links and documents, approve / ask for more / reject.

**D5 · Reviews.** Couples can't rate a vendor after the wedding, and vendors have no public
record beyond our verification badge.

**D6 · Scheduled jobs.** Nothing runs on a timer: hold expiry (B2), saait reminders, nudges for
requests a vendor hasn't answered, the weekly digest. Needs `pg_cron` plus a worker function.

**D7 · Search in the database.** No full-text or trigram index, and no function that answers the
app's actual question — "photographers free on all three of my dates, sorted". `mala_candidates`
is the closest thing and it's private to Mala.

**D8 · Getting real vendors in.** No bulk import, no "claim this listing", no invite flow. Someone
has to enter the first hundred businesses.

**D9 · Analytics.** No event tracking, so there's no way to see where couples drop out.

**D10 · Nepali.** `lang` is in the store and only Welcome and the tab bar are translated. The
settings toast admits it. Either commit to it or drop the toggle.

---

## E · Build, release and operations

**E1 · Neither app can be built for a store.** No `eas.json`, no `ios.bundleIdentifier`, no
`android.package`, no EAS project id. `npx eas build` has nothing to work from.

**E2 · No store metadata.** Screenshots, descriptions, a privacy policy URL, a support address
and a domain — all needed before review, none of them exist.

**E3 · In-app account deletion is missing.** Apple requires it where an account can be created.
Needs a screen and a function that deletes the user and their data.

**E4 · No generated database types.** `supabase gen types typescript` has never been run, so the
app will hand-write row shapes and drift from the schema silently. Worth doing before C's wiring
work, not after.

**E5 · CI only lints.** It runs `tsc` and `expo lint` per app plus Mala's tests. It doesn't apply
migrations, deploy functions, or test row level security. Policies are the most security-critical
code here and nothing checks them.

**E6 · One environment.** There's no staging project; `main` and production are the same
database. The seed script writes sample vendors straight into it.

**E7 · Free tier.** The project pauses after a week of inactivity and keeps no daily backups.
That's $25/month to fix, and it should be fixed before any real vendor data exists.

**E8 · Nothing is watching.** No error tracking in the apps or the function, no uptime check, no
alert when Mala starts failing or the model bill spikes.

---

## F · Mala, now that she works

**F1 · The deployed function is old code.** It predates today's fixes to pricing, the date, the
token budget and the language. One `supabase functions deploy mala` away.

**F2 · Not wired to the app.** C5. The function returns database rows with UUIDs; the Mala tab
renders `src/data/vendors.ts` by slug. This lands with the rest of C.

**F3 · No memory between turns.** The function accepts `history` and the app never sends it, so
"try Falgun 20 instead" arrives with no idea what came before.

**F4 · Swap and refine are local.** `swapVendor` and the follow-up taps work on the device's copy
of a mala; there's no server equivalent, so a swap wouldn't survive a reload.

**F5 · No streaming.** Two to four seconds of silence per mala. The stringing animation covers it
for now; streaming the reply would feel better.

**F6 · No global spend cap.** There's a per-couple daily limit but nothing stops the account
itself running away. OpenRouter can cap a key — set it.

**F7 · The model still slips.** Occasional romanized Nepali ("ko lagi") despite being told not to,
and the odd `why` that doesn't match the price line. Both cosmetic, both worth another pass once
there are real vendors to plan with.

---

## G · Smaller things

**G1** `profiles` has no way for a couple to see a vendor's name, or the reverse — chat gets names
from the vendor row, which won't hold once vendor staff have accounts.
**G2** `handle_new_user` fails the whole signup if the profile insert fails; no retry.
**G3** The storage upload policy casts the first path segment to `uuid` and throws on anything
else, instead of refusing politely.
**G4** `vendor_packages` is limited to four by a trigger that counts rows — a race could allow a
fifth.
**G5** No soft delete anywhere, so removing a vendor takes their history with them.
**G6** Both apps ship their own copy of `bs-calendar.ts`, `saait.ts` and `format.ts`. They've
already drifted once.
**G7** No offline handling: every screen assumes the data is simply there.
**G8** `apps/*/dist` is committed to the repo.

---

## Suggested order

1. **A1, A2** — turn on phone auth, make failure loud. Nothing can be tested without it.
2. **E4, B1, B2, B3, B4, B7** — generate types, then fix the schema while nothing depends on it.
3. **A3, A4, A5** — session-aware gate, persistence, a real sign-out.
4. **A6 / C1–C6** — move both apps onto the database, Mala (F2, F3) included.
5. **E5, E6, E7** — RLS tests in CI, a staging project, Pro.
6. **D3, D4** — notifications and the admin screen; the first real vendors need both.
7. **E1, E2, E3** — everything needed to put a build in front of people.
8. **D1, D2** — payments, if they're in scope at all for launch.
