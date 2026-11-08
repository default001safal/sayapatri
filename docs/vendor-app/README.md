# Vendor app designs (सयपत्री व्यवसाय)

Renders of the vendor side from the design canvas (section 9). The app itself is in [`apps/vendor`](../../apps/vendor). Tabs: **Today · Requests · Calendar · Business**.

| Screen | What it does |
|---|---|
| `welcome.png` | "Couples with a date, looking for you": the same dhaka, flower and promise badges as the couple app, marked "for vendors" |
| `business.png` | Step 1: what you do (one of the eight categories), business name and area |
| `verify.png` | Step 2: show us your work. Photos, social pages, three past weddings, and optionally a website and registration. Reviewed online, no visit |
| `today.png` | New requests, this saait season's dates (booked, held, free), and the week in numbers |
| `requests.png` | Requests grouped by lagan date on lokta, with Open / Held / Booked / Declined filters |
| `request.png` | One couple: their date, guests, budget, source and the package they asked about, pinned on lokta paper; one-tap replies |
| `quote.png` | A quote built from the package they picked × their guests, plus extras, the advance and the hold-until date |
| `calendar.png` | The patro month: booked, held, closed, saait days and request counts; tap a day to act |
| `listing.png` | Your listing as couples see it, how complete it is, and your team and payouts |
| `prices.png` | Prices couples see upfront. In the app this screen is now **Packages and prices**: up to four packages (name, price per plate or per wedding, what's included, "Most booked") and extras |

It runs on the same Supabase schema: `vendors`, `vendor_packages`, `vendor_prices`, `vendor_availability`, `vendor_verifications`, `requests`, `messages` and `bookings`.
