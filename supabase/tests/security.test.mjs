// Who can see and change what. Each of these was a hole in the first schema (docs/BACKLOG.md, B).
import { world, request, F16, F20 } from './fixtures.mjs';

export default [
  // ---------- Privacy ----------
  ['a wedding is visible only to its own couple', async (t) => {
    const w = await world(t);
    t.eq((await t.as(w.couple, `select id from public.weddings`)).length, 1, 'own');
    t.eq((await t.as(w.stranger, `select id from public.weddings`)).length, 0, 'stranger');
    t.eq((await t.as(null, `select id from public.weddings`)).length, 0, 'signed out');
  }],
  ['a request is visible to its couple and its vendor, nobody else', async (t) => {
    const w = await world(t);
    await request(t, w.couple, w.w1, w.vendor);
    t.eq((await t.as(w.couple, `select id from public.requests`)).length, 1, 'couple');
    t.eq((await t.as(w.vendorUser, `select id from public.requests`)).length, 1, 'vendor');
    t.eq((await t.as(w.couple2, `select id from public.requests`)).length, 0, 'other couple');
  }],
  ['B5 · a draft vendor’s prices and packages are not public', async (t) => {
    const w = await world(t);
    t.eq((await t.as(null, `select label from public.vendor_prices where vendor_id = $1`, [w.draft])).length, 0, 'prices, signed out');
    t.eq((await t.as(w.stranger, `select name from public.vendor_packages where vendor_id = $1`, [w.draft])).length, 0, 'packages, stranger');
    t.eq((await t.as(w.vendorUser, `select label from public.vendor_prices where vendor_id = $1`, [w.draft])).length, 1, 'owner still sees them');
  }],
  ['nobody can make themselves an admin', async (t) => {
    const w = await world(t);
    await t.fails(w.couple, `update public.profiles set role = 'admin' where id = $1`, [w.couple], /role/i);
  }],

  // ---------- Requests can only move the way the product says ----------
  ['B3 · a couple cannot mark their own request booked', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.fails(w.couple, `update public.requests set status = 'booked' where id = $1`, [r.id]);
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'waiting', 'status');
  }],
  ['B3 · a couple cannot write themselves a quote', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.fails(w.couple, `update public.requests set quote_amount = 1 where id = $1`, [r.id]);
    t.eq((await t.q(`select quote_amount from public.requests where id = $1`, [r.id]))[0].quote_amount, null, 'quote');
  }],
  ['B3 · a vendor cannot change the guest count', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.fails(w.vendorUser, `update public.requests set guests = 1000 where id = $1`, [r.id]);
    t.eq((await t.q(`select guests from public.requests where id = $1`, [r.id]))[0].guests, 300, 'guests');
  }],
  ['B3 · a new request always starts as waiting, whatever the app sends', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor, F16, { status: 'booked', quote_amount: 1 });
    t.eq([r.status, r.quote_amount], ['waiting', null], 'new request');
  }],
  ['a request must be for one of the couple’s own lagan dates', async (t) => {
    const w = await world(t);
    await t.fails(w.couple, `insert into public.requests (wedding_id, vendor_id, date_bs, guests) values ($1, $2, '2083-12-01', 300)`, [w.w1, w.vendor], /lagan/i);
  }],

  // ---------- Messages ----------
  ['B4 · nobody can rewrite someone else’s message', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    const [m] = await t.as(w.couple, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'Are you free?') returning id`, [r.id, w.couple]);
    await t.fails(w.vendorUser, `update public.messages set body = 'I take it back' where id = $1`, [m.id]);
    t.eq((await t.q(`select body from public.messages where id = $1`, [m.id]))[0].body, 'Are you free?', 'body');
  }],
  ['B4 · the recipient can mark a message read; the sender cannot', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    const [m] = await t.as(w.couple, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'Hello') returning id`, [r.id, w.couple]);
    await t.as(w.couple, `update public.messages set read_at = now() where id = $1`, [m.id]);
    t.eq((await t.q(`select read_at from public.messages where id = $1`, [m.id]))[0].read_at, null, 'sender marking own message');
    await t.as(w.vendorUser, `update public.messages set read_at = now() where id = $1`, [m.id]);
    t.eq((await t.q(`select read_at is not null as read from public.messages where id = $1`, [m.id]))[0].read, true, 'recipient');
  }],
  ['you cannot send a message as someone else', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.fails(w.couple, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'hi')`, [r.id, w.vendorUser]);
  }],
];
