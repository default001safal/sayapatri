// Holds and bookings: one vendor, one day, one couple. (docs/BACKLOG.md, B1 and B2)
import { world, request, F16, F20 } from './fixtures.mjs';

const QUOTE = JSON.stringify({ lines: [{ label: 'Classic · 300 × Rs 1,800', amount: 540000 }], advance_pct: 20, total: 540000 });
/** The vendor says yes with a quote, the way the vendor app does. */
const quote = (t, w, r) => t.as(w.vendorUser, `select public.send_quote($1, $2::jsonb)`, [r.id, QUOTE]);

export default [
  ['the vendor holds a date for a couple', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [r.id]);
    const [row] = await t.q(`select status, hold_until from public.requests where id = $1`, [r.id]);
    t.eq(row.status, 'held', 'status');
    t.eq((await t.q(`select status from public.vendor_availability where vendor_id = $1 and date_bs = $2`, [w.vendor, F16]))[0]?.status, 'pending', 'calendar');
  }],
  ['B2 · a held date cannot be held for another couple', async (t) => {
    const w = await world(t);
    const a = await request(t, w.couple, w.w1, w.vendor);
    const b = await request(t, w.couple2, w.w2, w.vendor);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [a.id]);
    await t.fails(w.vendorUser, `select public.hold_date($1, 14)`, [b.id], /already|taken|held/i);
  }],
  ['B2 · a held date cannot be booked by another couple', async (t) => {
    const w = await world(t);
    const a = await request(t, w.couple, w.w1, w.vendor);
    const b = await request(t, w.couple2, w.w2, w.vendor);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [a.id]);
    await quote(t, w, b);
    await t.fails(w.couple2, `select public.confirm_booking($1)`, [b.id], /already|taken|held/i);
  }],
  ['B2 · an expired hold frees the date', async (t) => {
    const w = await world(t);
    const a = await request(t, w.couple, w.w1, w.vendor);
    const b = await request(t, w.couple2, w.w2, w.vendor);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [a.id]);
    await t.q(`update public.requests set hold_until = now() - interval '1 day' where id = $1`, [a.id]);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [b.id]);
    t.eq((await t.q(`select status from public.requests where id = $1`, [a.id]))[0].status, 'replied', 'the old hold lapsed');
    t.eq((await t.q(`select status from public.requests where id = $1`, [b.id]))[0].status, 'held', 'the new couple holds it');
  }],
  ['B1 · two couples cannot book the same vendor on the same day', async (t) => {
    const w = await world(t);
    const a = await request(t, w.couple, w.w1, w.vendor);
    const b = await request(t, w.couple2, w.w2, w.vendor);
    await quote(t, w, a);
    await quote(t, w, b);
    await t.as(w.couple, `select public.confirm_booking($1)`, [a.id]);
    await t.fails(w.couple2, `select public.confirm_booking($1)`, [b.id], /already|taken|booked/i);
    t.eq((await t.q(`select count(*)::int as n from public.bookings`))[0].n, 1, 'bookings');
  }],
  ['B1 · the same vendor can be booked on a different day', async (t) => {
    const w = await world(t);
    const a = await request(t, w.couple, w.w1, w.vendor, F16);
    const b = await request(t, w.couple2, w.w2, w.vendor, F20);
    await quote(t, w, a);
    await quote(t, w, b);
    await t.as(w.couple, `select public.confirm_booking($1)`, [a.id]);
    await t.as(w.couple2, `select public.confirm_booking($1)`, [b.id]);
    t.eq((await t.q(`select count(*)::int as n from public.bookings`))[0].n, 2, 'bookings');
  }],
  ['a couple cannot book a vendor who hasn’t agreed', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.fails(w.couple, `select public.confirm_booking($1)`, [r.id], /agreed/i);
  }],
  ['the vendor can mark a request booked straight away', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `select public.confirm_booking($1, 450000)`, [r.id]);
    t.eq((await t.q(`select amount from public.bookings`))[0].amount, 450000, 'amount');
  }],
  ['accepting a quote books it, with the advance worked out', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await quote(t, w, r);
    const [b] = await t.as(w.couple, `select (public.confirm_booking($1)).*`, [r.id]);
    t.eq([b.amount, b.advance, b.confirmed_by], [540000, 108000, w.couple], 'booking');
  }],
  ['booking twice is harmless', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await quote(t, w, r);
    await t.as(w.couple, `select public.confirm_booking($1)`, [r.id]);
    await t.as(w.couple, `select public.confirm_booking($1)`, [r.id]);
    t.eq((await t.q(`select count(*)::int as n from public.bookings`))[0].n, 1, 'bookings');
  }],
  ['the vendor’s first message answers a waiting request', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'Namaste! Yes, we are free.')`, [r.id, w.vendorUser]);
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'replied', 'status');
  }],
  ['a booking marks the request booked and the day taken', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await quote(t, w, r);
    await t.as(w.couple, `select public.confirm_booking($1)`, [r.id]);
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'booked', 'request');
    t.eq((await t.q(`select status from public.vendor_availability where vendor_id = $1 and date_bs = $2`, [w.vendor, F16]))[0].status, 'booked', 'calendar');
  }],
  ['a day the vendor marked booked themselves cannot be held', async (t) => {
    const w = await world(t);
    await t.q(`insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, $2, '2027-02-28', 'booked')`, [w.vendor, F16]);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.fails(w.vendorUser, `select public.hold_date($1, 14)`, [r.id], /already|taken|booked/i);
  }],
  ['only the vendor can hold; only the two of them can book', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.fails(w.couple, `select public.hold_date($1, 14)`, [r.id], /vendor/i);
    await t.fails(w.stranger, `select public.confirm_booking($1)`, [r.id], /not yours|not your|permission/i);
  }],
  ['cancelling a held request frees the day', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [r.id]);
    await t.as(w.couple, `select public.cancel_request($1)`, [r.id]);
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'cancelled', 'request');
    t.eq((await t.q(`select count(*)::int as n from public.vendor_availability where vendor_id = $1 and date_bs = $2 and status <> 'free'`, [w.vendor, F16]))[0].n, 0, 'calendar');
  }],
  ['a vendor sends a quote; the couple sees it', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor, F16, { package_id: w.pkg });
    await t.as(w.vendorUser, `select public.send_quote($1, $2::jsonb)`, [r.id, JSON.stringify({ lines: [{ label: 'Classic · 300 × Rs 1,800', amount: 540000 }], advance_pct: 20, total: 540000 })]);
    const [seen] = await t.as(w.couple, `select status, quote_amount from public.requests where id = $1`, [r.id]);
    t.eq([seen.status, seen.quote_amount], ['replied', 540000], 'quote');
  }],
];
