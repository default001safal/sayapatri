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
- **Shortlist** and **malas**.
- **Requests** with the package asked about, holds, visits and quotes.
- **Messages** and **bookings**. Confirming a booking marks the vendor's date as booked.

Row level security keeps each wedding visible only to its members. Each vendor sees only the requests sent to them. Messages and requests are published for Realtime.

Sign-in is by phone code, so an SMS provider needs to be added under Auth in the Supabase dashboard.

Roles: at sign-up each app asks for `couple` or `vendor`, and nothing else is accepted. Users can't change their own role. Admins, who review vendor verifications and can read their private documents, are made only by Sayapatri, in the SQL editor: `update public.profiles set role = 'admin' where phone = '+977…';`
