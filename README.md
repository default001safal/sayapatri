# Sayapatri (सयपत्री)

A wedding marketplace for Nepal. Couples add the lagan dates their pandit gave them and see which verified vendors are free on each one; Mala, the AI planner, strings a package of vendors for a date. Vendors keep their calendars, answer requests and confirm bookings.

| Folder | What's in it |
|---|---|
| [`apps/couple`](apps/couple) | The couple app (Expo SDK 58, Expo Router). Runs on sample data today. |
| [`docs/vendor-app`](docs/vendor-app) | Vendor app designs (Today, Requests, Calendar, Business). Code comes next, in `apps/vendor`. |
| [`marketing/launch`](marketing/launch) | Launch posts for Instagram, Facebook and TikTok, with captions and scripts. |
| [`supabase`](supabase) | Database schema, row level security, storage and seed data for the Supabase project. |
| [`docs`](docs) | [`FLOW.md`](docs/FLOW.md): every screen, every tap, and where it goes. |

## Couple app

```bash
cd apps/couple
npm install
cp .env.example .env.local   # Supabase URL is filled in; add the publishable key
npx expo start               # scan the QR code with Expo Go
```

## Backend

The Supabase project is `rfkuqjxmykgimcszmleo`. To apply the schema:

```bash
npx supabase login
npx supabase link --project-ref rfkuqjxmykgimcszmleo
npx supabase db push          # runs supabase/migrations
npx supabase db reset --linked  # optional, dev only: also loads seed.sql sample vendors
```

What the schema covers:

- **Profiles** for couples and vendors.
- **Weddings** with lagan dates (Bikram Sambat keys plus the AD date) and family members.
- **Vendors** with prices, photos (the `vendor-photos` bucket) and availability per date.
- **Shortlist** and **malas**.
- **Requests** with holds, visits and quotes.
- **Messages** and **bookings**. Confirming a booking marks the vendor's date as booked.

Row level security keeps each wedding visible only to its members. Each vendor sees only the requests sent to them. Messages and requests are published for Realtime.

Sign-in is by phone code, so an SMS provider needs to be added under Auth in the Supabase dashboard.
