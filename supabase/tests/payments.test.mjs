// Paying the advance: who can start a payment, who can say it went through, and what it changes.
import { world, request } from './fixtures.mjs';

// w1 has booked the garden lawn, with a Rs 40,000 advance.
async function booked(t, w, advance = 40000) {
  const r = await request(t, w.couple, w.w1, w.vendor);
  await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [r.id]);
  await t.as(w.couple, `select public.confirm_booking($1, 400000)`, [r.id]);
  await t.q(`update public.bookings set advance = $2 where request_id = $1`, [r.id, advance]);
  return r;
}

const settle = (t, id, status = 'completed') => t.q(`select * from public.settle_payment($1, $2, 'pidx-1', 'txn-1', '{}')`, [id, status]);

export default [
  ['the couple and the vendor see what the advance is; nobody else does', async (t) => {
    const w = await world(t);
    const r = await booked(t, w);
    const [c] = await t.as(w.couple, `select advance, currency, payable, paid_at from public.booking_payment($1)`, [r.id]);
    t.eq([c.advance, c.currency, c.payable, c.paid_at], [40000, 'NPR', true, null], 'the couple');
    const [v] = await t.as(w.vendorUser, `select advance from public.booking_payment($1)`, [r.id]);
    t.eq(v.advance, 40000, 'the vendor');
    t.eq((await t.as(w.stranger, `select * from public.booking_payment($1)`, [r.id])).length, 0, 'a stranger sees nothing');
  }],

  ['only the couple starts a payment, for the booking\'s advance, after booking', async (t) => {
    const w = await world(t);
    const early = await request(t, w.couple, w.w1, w.vendor, '2083-11-20');
    await t.fails(w.couple, `select public.start_payment($1, 'khalti')`, [early.id], /Book the date first/);
    const r = await booked(t, w);
    const [p] = await t.as(w.couple, `select * from public.start_payment($1, 'esewa')`, [r.id]);
    t.eq([p.amount, p.status, p.provider, p.test], [40000, 'initiated', 'esewa', false], 'the advance, not a number from the phone');
    await t.fails(w.vendorUser, `select public.start_payment($1, 'khalti')`, [r.id], /Not your booking/);
    await t.fails(w.stranger, `select public.start_payment($1, 'khalti')`, [r.id], /Not your booking/);
    await t.fails(w.couple, `select public.start_payment($1, 'cash')`, [r.id], /Khalti or eSewa/);
  }],

  ['nobody marks a wallet payment paid but the pay function', async (t) => {
    const w = await world(t);
    const r = await booked(t, w);
    const [p] = await t.as(w.couple, `select * from public.start_payment($1, 'khalti')`, [r.id]);
    await t.fails(w.couple, `update public.payments set status = 'completed' where id = $1`, [p.id], /permission/);
    await t.fails(w.couple, `insert into public.payments (booking_id, request_id, wedding_id, vendor_id, amount, provider, status) select booking_id, request_id, wedding_id, vendor_id, 1, 'khalti', 'completed' from public.payments where id = $1`, [p.id], /permission/);
    await t.fails(w.couple, `select public.settle_payment($1, 'completed')`, [p.id], /permission/);
  }],

  ['a completed payment marks the advance paid, once, and owes the vendor', async (t) => {
    const w = await world(t);
    const r = await booked(t, w);
    const [p] = await t.as(w.couple, `select * from public.start_payment($1, 'khalti')`, [r.id]);
    await settle(t, p.id);
    const [c] = await t.as(w.couple, `select payable, paid_with, paid_at is not null as paid from public.booking_payment($1)`, [r.id]);
    t.eq([c.payable, c.paid_with, c.paid], [false, 'khalti', true], 'paid with Khalti');
    const payouts = await t.as(w.vendorUser, `select amount, paid_at from public.payouts`);
    t.eq(payouts.map((x) => [x.amount, x.paid_at]), [[40000, null]], 'Sayapatri owes the vendor the advance');
    await t.fails(w.couple, `select public.start_payment($1, 'esewa')`, [r.id], /already paid/);
    const [late] = await settle(t, p.id, 'failed');
    t.eq(late.status, 'completed', 'a late failure never undoes money received');
  }],

  ['test-mode payments never count as money received', async (t) => {
    const w = await world(t);
    const r = await booked(t, w);
    const [p] = await t.as(w.couple, `select * from public.start_payment($1, 'khalti', true)`, [r.id]);
    await settle(t, p.id);
    const [c] = await t.as(w.couple, `select payable, paid_at from public.booking_payment($1)`, [r.id]);
    t.eq([c.payable, c.paid_at], [true, null], 'still to pay');
    t.eq((await t.q(`select count(*)::int as n from public.payouts`))[0].n, 0, 'nothing owed');
  }],

  ['the vendor can mark an advance received in cash; the couple can\'t', async (t) => {
    const w = await world(t);
    const r = await booked(t, w);
    await t.fails(w.couple, `select public.mark_advance_paid($1, 'cash')`, [r.id], /Only the vendor/);
    await t.as(w.vendorUser, `select public.mark_advance_paid($1, 'cash')`, [r.id]);
    const [c] = await t.as(w.couple, `select payable, paid_with from public.booking_payment($1)`, [r.id]);
    t.eq([c.payable, c.paid_with], [false, 'cash'], 'paid in cash');
  }],

  ['no advance, or a vendor abroad: nothing to pay through a wallet', async (t) => {
    const w = await world(t);
    const r = await booked(t, w, 0);
    const [c] = await t.as(w.couple, `select payable from public.booking_payment($1)`, [r.id]);
    t.eq(c.payable, false, 'no advance');
    await t.fails(w.couple, `select public.start_payment($1, 'khalti')`, [r.id], /no advance/);
    await t.q(`update public.bookings set advance = 500 where request_id = $1`, [r.id]);
    await t.q(`update public.vendors set currency = 'USD' where id = $1`, [w.vendor]);
    await t.fails(w.couple, `select public.start_payment($1, 'khalti')`, [r.id], /only take rupees/);
  }],
];
