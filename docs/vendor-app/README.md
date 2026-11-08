# Vendor app designs (सयपत्री व्यवसाय)

The first renders of the vendor side, from the design canvas (section 9). Tabs: **Today · Requests · Calendar · Business**.

| Screen | What it does |
|---|---|
| `welcome.png` | "Couples with a date, looking for you": the same dhaka, flower and promise badges as the couple app, marked "for vendors" |
| `business.png` | Step 1: what you do (one of the eight categories), business name and area |
| `visit.png` | Step 2: book the in-person verification visit that earns the "Visited" badge |
| `today.png` | New requests, this saait season's dates (booked, held, free), and the week in numbers |
| `requests.png` | Requests grouped by lagan date on lokta, with New / Held / Booked / Past filters |
| `request.png` | One couple: their date, guests, budget and source pinned on lokta paper; one-tap replies |
| `quote.png` | A quote built from your own prices × their guests, advance and hold-until date |
| `calendar.png` | The patro month: booked, held, closed, saait days and request counts; tap a day to act |
| `listing.png` | Your listing as couples see it, how complete it is, and your team and payouts |
| `prices.png` | The prices couples see upfront, with a preview of the card and a 300-guest estimate |

It runs on the same Supabase schema: `vendors`, `vendor_prices`, `vendor_availability`, `requests`, `messages` and `bookings`.
