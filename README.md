# Sayapatri (सयपत्री)

A wedding marketplace for Nepal. Couples add the lagan dates their pandit gave them and see which verified vendors are free on each one, with their packages and prices; Mala, the AI planner, strings a whole team of vendors for a date. Vendors keep their calendars, answer requests with quotes and confirm bookings.

| Folder | What's in it |
|---|---|
| [`apps/couple`](apps/couple) | The couple app (Expo SDK 58, Expo Router). Runs on sample data today. |
| [`apps/vendor`](apps/vendor) | Sayapatri for vendors: sign-up with online verification, Today, Requests (quotes, holds, visits, bookings), Calendar, and Business (packages and prices, photos, verification). Runs on sample data today. |
| [`docs/vendor-app`](docs/vendor-app) | Vendor app designs from the canvas. |
| [`marketing/launch`](marketing/launch) | Launch posts for Instagram, Facebook and TikTok, with captions and scripts. |
| [`supabase`](supabase) | Database schema, row level security, storage and seed data for the Supabase project. |
| [`docs`](docs) | [`FLOW.md`](docs/FLOW.md): every screen, every tap, and where it goes. |

## Running the apps

```bash
cd apps/couple               # or apps/vendor
npm install
cp .env.example .env         # the Supabase URL and publishable key are filled in
npx expo start               # scan the QR code with Expo Go
```

Both apps work without the backend: sign-in falls back to a demo code (any six digits), and sample couples and vendors stand in for real ones. Look for `SAMPLE` comments for what is simulated.

## Backend

The Supabase project is `rfkuqjxmykgimcszmleo`. To apply the schema:

```bash
npx supabase login
npx supabase link --project-ref rfkuqjxmykgimcszmleo
npx supabase db push          # runs supabase/migrations
npx supabase db reset --linked  # optional, dev only: also loads seed.sql sample vendors
```

`seed.sql` is generated from the couple app's sample vendors, so both always match. After changing them, run from `apps/couple`: `npx tsx ../../supabase/scripts/generate-seed.ts > ../../supabase/seed.sql`.

What the schema covers:

- **Profiles** for couples and vendors.
- **Weddings** with lagan dates (Bikram Sambat keys plus the AD date) and family members.
- **Vendors** with packages (up to four, one "Most booked"), extras, photos (the `vendor-photos` bucket) and availability per date.
- **Verification** done online: photos, social pages, past weddings and private documents (the `vendor-docs` bucket). Approval publishes the vendor with the month's badge.
- **Celebrations**: a wedding can be in Nepal, where the couple lives abroad, or both (an engagement in Dallas, the big wedding in Kathmandu). Each celebration has its own place, date and guest count; requests and malas say which one they're for.
- **Vendors abroad**: each vendor has a country, a currency (USD in the US, GBP in the UK…), how far they go (`local`, `country`, or `abroad`, which for a vendor abroad includes Nepal), whether they ship abroad (cards, outfits, jewellery, gifts), and languages. Places abroad are named metros ("Dallas–Fort Worth"), not coordinates.
- **27 categories**, from the eight essentials to cards, video invites, return gifts, sangeet dance, mithai, the doli and reels. Cards and gifts can be priced per piece, counted one per family (guests ÷ 3).
- **Exchange rates** in `fx_rates` (rupees per unit), refreshed daily by the `rates` function (below); budgets and Mala's ordering compare everything in rupees.
- **Reviews** after the wedding, one per booking, with one public reply from the vendor. The average and count are on `vendors.rating` / `review_count`.
- **Invites**: listings Sayapatri adds for businesses not on the app yet, each with a code its owner claims.
- **Events** for the funnel, and a **help queue** for notes and call-back requests from both apps.
- **Shortlist** and **malas**.
- **Requests** with the package asked about, holds, visits and quotes.
- **Messages** and **bookings**. Confirming a booking marks the vendor's date as booked.

Row level security keeps each wedding visible only to its members. Each vendor sees only the requests sent to them. Messages and requests are published for Realtime.

Sign-in is by phone code, so an SMS provider needs to be added under Auth in the Supabase dashboard.

Roles: at sign-up each app asks for `couple` or `vendor`, and nothing else is accepted. Users can't change their own role. Admins, who review vendor verifications and can read their private documents, are made only by Sayapatri, in the SQL editor: `update public.profiles set role = 'admin' where phone = '+977…';`

## Signing in

Both apps offer **Continue with Google** and **a code by email**, free at any size. Codes by
text (SMS) appear once a provider is set up and `EXPO_PUBLIC_SIGN_IN` is set to
`google,email,phone` in the Expo environment variables. Demo builds show all three.

**Google** (free):
1. console.cloud.google.com: a project, an OAuth consent screen (External, published), then
   Credentials › OAuth client ID › Web application, with the redirect URI
   `https://rfkuqjxmykgimcszmleo.supabase.co/auth/v1/callback`.
2. Supabase › Authentication › Sign In / Providers › Google: on, with that client ID and secret.
3. Supabase › Authentication › URL Configuration › Redirect URLs: add `sayapatri://**` and
   `sayapatri-vendor://**`, the apps' own links that Google hands back to.

**Email codes** (free up to a few hundred a day):
1. An SMTP sender: Brevo's free plan works with one verified sender address; Resend's wants a
   domain of your own. Put its SMTP details in Supabase › Authentication › Emails › SMTP Settings.
   (Supabase's built-in sender only reaches your own team's addresses.)
2. Supabase › Authentication › Emails › Templates: in both **Magic link** and **Confirm sign up**,
   put the code in the email, e.g. `Your Sayapatri code is {{ .Token }}`.
3. Email OTP length 6, or set `EXPO_PUBLIC_EMAIL_CODE_LENGTH` to match.

**Text codes for testers** before SMS is real: Supabase › Authentication › Sign In / Providers ›
Phone takes test numbers with fixed codes; nothing is sent to them.

## Mala, the AI planner

Mala runs as a Supabase edge function in [`supabase/functions/mala`](supabase/functions/mala), not in the app: the model key stays on the server, and the model never touches the database.

Mala plans one celebration at a time (the app sends which), only from vendors who serve its place, priced in that place's currency.

Each turn goes: the function reads the couple's wedding **as the couple** (their own JWT, so row level security still decides what they can see) → asks Postgres for the vendors who are genuinely free on that lagan date, big enough for the guest count, cheapest first, six per category → hands the model only that list → then checks every id it sends back against the list and works out every rupee in TypeScript. A vendor that wasn't offered is dropped. A package belonging to someone else is ignored. A date that isn't theirs is replaced. Any rupee figure the model writes into its reply is taken out, because the app prints the real one underneath.

If the model is slow, rate-limited, misconfigured or talking nonsense, [`fallback.ts`](supabase/functions/mala/fallback.ts) answers with the prototype's own rules, so a couple always gets a mala. Every run is written to `mala_runs` with its tokens, latency and whether the model or the fallback answered; that table is also the daily cap.

```bash
npx supabase db push                                     # adds mala_candidates, mala_runs
npx supabase secrets set MALA_API_KEY=… MALA_BASE_URL=… MALA_MODEL=…
npx supabase functions deploy mala
```

| Secret | What it's for | Default |
|---|---|---|
| `MALA_API_KEY` | The model key. Without it the fallback answers everything. | — |
| `MALA_BASE_URL` | The provider's OpenAI-compatible root | `https://openrouter.ai/api/v1` |
| `MALA_MODEL` | The model id, exactly as the provider writes it | `deepseek/deepseek-v4.1-flash-1017` |
| `MALA_API_KEY_ID` | Only for providers that issue an id and a secret | — |
| `MALA_AUTH_PREFIX` | `Bearer`, or `Basic` to base64 `id:secret`, or any other scheme word | `Bearer` |
| `MALA_DAILY_LIMIT` | Malas one couple may string a day | `40` |
| `MALA_REASONING` | `off`, or `low`/`medium`/`high`. Thinking models spend the output budget before they write, so `off` buys back the tokens and the seconds. Dropped automatically if a provider refuses it. | `off` |
| `MALA_MAX_TOKENS`, `MALA_TEMPERATURE`, `MALA_TIMEOUT_MS`, `MALA_JSON_MODE` | Tuning | `2500`, `0.4`, `20000`, `true` |

Changing provider is a secret, not a deploy: the call is the ordinary `POST /chat/completions`, and the auth header is built from the two `AUTH` settings. Mala runs on DeepSeek-V4.1-Flash, through OpenRouter:

```bash
npx supabase secrets set \
  MALA_API_KEY=sk-or-v1-…  MALA_BASE_URL=https://openrouter.ai/api/v1 \
  MALA_MODEL=deepseek/deepseek-v4.1-flash-1017
```

The same model elsewhere, should a bill or an outage make it worth moving — only these two change:

| Through | `MALA_BASE_URL` | `MALA_MODEL` |
|---|---|---|
| OpenRouter | `https://openrouter.ai/api/v1` | `deepseek/deepseek-v4.1-flash-1017` |
| DeepSeek direct | `https://api.deepseek.com/v1` | `deepseek-flash` |
| Deploy | `https://api.deploy.com/api/v1` | `deepseek-ai/deepseek-v4.1-flash-1017` |

A mala is about 2,100 tokens in and 500 out — roughly 4,000 malas to the dollar at OpenRouter's rate for Flash, and two or three seconds each.

Trying it, with a signed-in couple's access token:

```bash
curl -s https://rfkuqjxmykgimcszmleo.supabase.co/functions/v1/mala \
  -H "Authorization: Bearer $COUPLE_JWT" -H 'content-type: application/json' \
  -d '{"prompt":"A garden wedding on Falgun 16. Cinematic film, simple decor."}' | jq
```

The parts that don't need the network — pricing, the checks on the model's reply, the fallback — are covered by `npx -y tsx supabase/functions/mala/mala.test.ts`, which CI runs on every push.

## Notifications

Triggers write every event worth telling someone about — a new request, a message, a hold, a quote, a booking, a hold about to run out, a verification decision — into `notifications`. That table is the in-app inbox (realtime, so it updates live) and the outbox for push. The [`notify`](supabase/functions/notify) function delivers the outbox through Expo's push service, one push per device, forgets devices Expo says are gone, and retries failures with a growing wait. Turning off "replies" in settings keeps notifications in the app but off the lock screen.

One-time setup, after `db push`:

```bash
npx supabase secrets set NOTIFY_SECRET=<a long random string>
npx supabase functions deploy notify --no-verify-jwt
```

Then in the SQL editor, so pg_cron calls it every minute:

```sql
create extension if not exists pg_net;
select vault.create_secret('https://rfkuqjxmykgimcszmleo.supabase.co', 'project_url');
select vault.create_secret('<the same NOTIFY_SECRET>', 'notify_secret');
select cron.schedule('sayapatri-notify', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/notify',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-notify-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_secret')),
    body := '{}'::jsonb);
$$);
```

The other two jobs — releasing lapsed holds every five minutes and reminding couples two days before a hold ends — are set up by the migration itself.

## Search, account deletion, admin

- `search_vendors(query, category, dates, guests, area, country, city, ships)` — `country`/`city` keep vendors who serve that place; `ships` adds vendors anywhere who ship there. "photographer" picks the category; style words like "lawn", "cinematic" or "bridal" pick it and narrow it; anything else matches name, area and description. Each result says which of the given lagan dates the vendor is free on, and they come back free-on-the-most-dates first, then cheapest.
- `delete_my_account()` — everything of yours goes. A vendor's listing is archived and its open requests answered; couples keep their conversations with the business.
- Who owns a listing (`vendors.owner_id`) is readable by nobody but Sayapatri; the vendor app asks `my_vendor_id()`. A new column on `vendors` needs its own `grant select (…)` (the tests fail until it has one).
- Vendors couples have written to can't be deleted, only archived: `select public.archive_vendor('<id>', 'why');`. To bring one back, set `archived_at = null`, then approve it again.
- `review_queue()` and `review_vendor(vendor, 'approved' | 'needs_more' | 'rejected', note, badge)` — admins only. Approving publishes the vendor and tells them; asking for more has to say what.
- **Inviting vendors.** In the vendor app, an admin opens Review vendors › Invite vendors, adds the business (name, what they do, where) and sends the code it gives, by WhatsApp or text. The owner taps "I have an invite code" on the vendor app's Welcome, signs in, and the listing is theirs; it stays hidden until they add photos and prices and pass review. Many at once, from a spreadsheet (name, what they do, city or metro, neighbourhood, country, note), in the SQL editor:

  ```sql
  select * from public.import_listings($$
  Himalayan Lens Studio	photo	Pokhara	Lakeside	NP	Sita, WhatsApp
  Lokta Press	cards	Dallas–Fort Worth	Irving	US
  $$);
  ```

  Copy the rows straight from Google Sheets or Excel (they paste as tab-separated). Each row comes back with its code, or why it was skipped.
- **Reviews.** `leave_review(request, stars, words)` for the couple, from the day after the wedding; `reply_to_review(review, words)` for the vendor, once; `hide_review(review)` for admins. The morning after a wedding, `ask_for_reviews()` (daily, by cron) asks the couple.
- **Help.** Notes and call-back requests from Help in both apps land in `feedback`; admins see them in the vendor app › Review vendors › Help, with the number to call, and mark them done.
- **The funnel.** `select * from public.funnel('couple');` (or `'vendor'`, with dates: `funnel('couple', '2026-11-01', '2026-11-30')`) — how many devices reached each step, in order.

## Exchange rates

The [`rates`](supabase/functions/rates) function fetches the day's rates from a free public feed (no key, no sign-up) and hands them to `apply_fx_rates()`, which refuses any rate more than 15% from yesterday's and logs it in `audit_log`. One-time setup, using the same secret and vault entries as `notify`:

```bash
npx supabase functions deploy rates --no-verify-jwt
```

```sql
select cron.schedule('sayapatri-rates', '20 0 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/rates',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-notify-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_secret')),
    body := '{}'::jsonb);
$$);
```

## Deploying the functions

`.github/workflows/functions.yml` deploys every edge function when `supabase/functions` changes on
main, after the functions' tests pass. It needs a `SUPABASE_ACCESS_TOKEN` repository secret (a
personal access token from supabase.com › Account › Access Tokens). Database changes are still
pasted into the SQL editor; every migration from 11 Nov on is safe to paste twice.

`20261124000000_coplan.sql` (planning together) and `20261128000000_events.sql` (every ceremony,
not just weddings) are both in, and the `mala` edge function has been redeployed for them.

One is waiting to be pasted:

1. `supabase/migrations/20261129000000_request_ceremony.sql` — `my_requests` returns the ceremony a
   request is for, with the name on the plan, so a vendor isn't shown "Bride & Groom" for a pasni.
   It drops and recreates the function, since the return type changes.

Until it's pasted the vendor app falls back to the names on the plan, so nothing breaks meanwhile.

Then, once: `supabase/add-ceremony-samples.sql`. The project was seeded when Sayapatri was only
for weddings, so it has no jyotishi and nobody for the flowers and the samagri — a shraddha reaches
two vendors, and the Astrologer and Flowers tiles lead nowhere. It adds three sample listings (a
jyotish kendra, a phool pasal, and a pandit who works pasni through shraddha) and skips any whose
slug is already there. `seed.sql` has them too, for a fresh database.

## Paying the advance

Couples pay a booking's advance from the chat, with Khalti or eSewa; the vendor sees it paid on the
request. Advances paid in cash or by bank, the vendor marks received. The amount is always the
booking's own (`bookings.advance`), and a payment only counts once the wallet itself says so: the
`pay` function asks Khalti's lookup or eSewa's status check, never the couple's browser. Money lands
in Sayapatri's merchant account; `payouts` lists what each vendor is owed (paid out by hand for now).

It's off until switched on. To try it with test money:

```sh
supabase secrets set PAYMENTS_MODE=test KHALTI_SECRET_KEY=<live_secret_key from test-admin.khalti.com>
supabase functions deploy pay --no-verify-jwt
```

eSewa's test merchant (`EPAYTEST`) needs nothing. Test payments are kept (`payments.test`) but never
mark an advance paid. For real money: a registered business, merchant accounts with both wallets,
then `PAYMENTS_MODE=live`, Khalti's live key, `ESEWA_PRODUCT_CODE` and `ESEWA_SECRET_KEY`. Vendors
abroad (dollars, pounds…) are paid directly for now; wallets only take rupees.

## Building for the stores

Each app has an `eas.json` with two profiles: `apk` (the installable APK, on the `main` update
channel) and `production` (a Play Store bundle, on the `production` channel). Bundle ids are
`com.sayapatri.app` and `com.sayapatri.vendor` — change them before the first store upload if
you want something else; they can't change afterwards.

**Android: two APKs that keep themselves current.** Sayapatri and Sayapatri for vendors are each
built once as an APK and then updated over the air: every push to main that touches an app runs
[Android apps](.github/workflows/android.yml), which publishes an update the installed apps
download the next time they open (they offer a restart). Only a native change (a new native
package, the icon, permissions in `app.json`) needs a new APK; the workflow notices from the app's
fingerprint and builds one, and the run's summary has the download link. Run it by hand from
Actions to publish now or force a new APK.

Both apps belong to the `sayapatri-team` organization on Expo (`owner` and the project id in each
`app.json`). The workflow uses one repository secret, `EXPO_TOKEN`: a robot's access token from
that organization's Access tokens page.

The apps run on sample data until the two public values are on Expo: the organization's
Environment variables page, for the `preview` environment (and `production` for the store build):
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The next update makes the
installed APKs the real apps, so turn on phone sign-in first. From a terminal instead:

```sh
cd apps/couple   # then again in apps/vendor
npx eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://rfkuqjxmykgimcszmleo.supabase.co --environment preview --environment production --visibility plaintext
npx eas env:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <publishable key> --environment preview --environment production --visibility plaintext
```

## Health check

`supabase/checks/health.sql` reads the live project and lists what's set up: the database update,
scheduled jobs, vault secrets, recent calls to `notify` and `rates`, when rates last changed, phones
registered for push, mala answers by source, accounts by sign-in, admins, sample vendors still
live, and photo buckets. Paste it into the SQL editor and run it; it changes nothing.

## Database tests

`supabase/tests` runs every migration on a fresh Postgres and tests who can see and change what — 155 tests, on every push — then runs the pasted migrations a second time, loads `seed.sql`, and pastes `add-ceremony-samples.sql` onto a project that already has vendors, so all of them stay working. See its [README](supabase/tests/README.md).
