# Sayapatri (सयपत्री) — wedding marketplace for Nepal

The app built from the approved Sayapatri design canvas. Couples add the lagan dates their pandit gave them, and every verified vendor shows whether they're free on each date. Mala, the AI planner, builds a package of vendors for a chosen date.

It runs on sample data for now. The Supabase schema is in [`supabase/`](../../supabase) and the client in `src/lib/supabase.ts`; wiring screens to it is the next step. Mala runs simple rules on the device.

## Run it

```bash
npm install
cp .env.example .env.local   # add the Supabase publishable key
npx expo start
```

- **On your phone:** install **Expo Go**, then scan the QR code. The project uses Expo SDK 58.
- **In a browser:** press `w` in the terminal, or run `npm run web`.

## Screens

Tabs are **Home · Mala · Inbox · Profile**. Every tap and where it goes is in [`docs/FLOW.md`](../../docs/FLOW.md).

| Screen | File | What it does |
|---|---|---|
| Welcome | `src/app/onboarding/index.tsx` | Tone-on-tone dhaka, नमस्ते, three promises on sayapatri badges, English / नेपाली |
| Onboarding 2–8 | `src/app/onboarding/*.tsx` | Whose wedding, city, lagan dates, guests and budget, needs (meets Mala), phone, code. One sayapatri per step |
| Ready | `src/app/onboarding/ready.tsx` | Your lagan card, then Mala with a first mala for the best date |
| Home | `src/app/(tabs)/index.tsx` | "Your लगन, made with love", city and weather, search, lagan card, categories, vendors free on your dates |
| Mala | `src/app/(tabs)/mala.tsx` | Start view, stringing beads, the package (swap, save, send), follow-ups, voice note |
| Inbox | `src/app/(tabs)/inbox.tsx` | Requests grouped by mala, replies first, filters |
| Profile | `src/app/(tabs)/profile.tsx` | The couple, My lagan, wedding details, wedding team, shortlist, malas |
| My lagan | `src/app/lagan.tsx` | Patro calendar on lokta |
| Category list | `src/app/browse.tsx` | List rows with quick chips and the filters sheet |
| Search | `src/app/search.tsx` | Grouped results, lagan date numerals, Ask Mala when nothing matches |
| Vendor | `src/app/vendor/[id].tsx` | Photo, rounded sheet, visited badge, prices for your guests, your dates on lokta, request sheet |
| Gallery | `src/app/gallery/[id].tsx` | Full-screen photos with captions |
| Chat | `src/app/chat/[id].tsx` | Request pinned on lokta, quick replies, hold, visit sheet, held card, confirm booking |
| Booked | `src/app/booked/[id].tsx` | शुभ बुकिङ! and the wedding team as a mala |
| Sent | `src/app/sent.tsx` | What happens after requests go out |
| Shortlist | `src/app/shortlist.tsx` | Compare your लगन grid, send requests for the best date |
| Your malas | `src/app/mala-history.tsx` | Every mala strung, reopen any |
| Settings, Help | `src/app/settings.tsx`, `src/app/help.tsx` | Language, notifications, account, sign out; talk to a person, FAQ, feedback |

Sheets (`src/components/sheet.tsx`, `planSheets.tsx`, `malaSheets.tsx`, `RequestSheet.tsx`) and the toast (`Toast.tsx`) are shared.

## Project layout

```
src/
  app/            screens (Expo Router: every file is a route)
  components/     AppText, Icon, Mark (the sayapatri), LaganCard, PatroCalendar, buttons, vendor cards, TabBar
  data/           SAMPLE vendors
  lib/            bs-calendar (Bikram Sambat), availability, mala (sample package builder), formatting, navigation
  store/          Zustand store: onboarding answers, lagan dates, shortlist, requests
  theme/          tokens (sindoor, lokta, ink), fonts, icon data and art generated from the canvas
```

## Design system

- **Type:** Fraunces for English headings, Figtree for text, Eczar for Devanagari display, Mukta for Nepali body text.
- **Colour:** white and ink, lokta-paper surfaces, sindoor red for what matters (lagan dates, the main action). Orange appears only in the sayapatri.
- **Icons:** Hugeicons (MIT) for categories and UI, Phosphor (MIT) for the tabs, and our own diyo, henna leaf and lipstick-and-mirror.

## Notes

- **Everything in `src/data` is invented:** vendors, prices and availability. For dates a vendor hasn't confirmed, the app makes up a fixed sample answer (`src/lib/availability.ts`).
- **Mala is a stand-in** (`src/lib/mala.ts`): it reads a date, a setting and a few wishes from the prompt and picks one free vendor per category. Replace it with the real service before launch.
- **Dates are stored in Bikram Sambat** as `YYYY-MM-DD` keys, e.g. `2083-11-14` is Falgun 14, 2083. Conversion uses `nepali-date-converter` (BS 2000–2090).
- **Nothing is saved yet.** Reloading starts again at Welcome with the demo answers filled in.
- **Vendor replies are simulated** (`src/lib/replies.ts`) so chats, holds and bookings can be tried end to end.
- **Toasts mark features that need the backend:** calls, attachments, voice, photo upload, support chat.
- **To switch tabs from a pushed screen, use `goToTab()`** from `src/lib/navigation.ts`.

## Checks

```bash
npx tsc --noEmit                 # typecheck
npx expo lint                    # lint
npx expo export -p web           # web build into dist/
```

## Next steps

1. Sign in with phone codes through Supabase Auth, and load and save the wedding, shortlist and malas.
2. Requests, messages and holds over Supabase Realtime, replacing the simulated replies.
3. The vendor app (designs on the canvas), so availability calendars stay current.
4. The real Mala service, with photo and voice input.
5. Nepali strings across every screen (Welcome and the tabs are done).
