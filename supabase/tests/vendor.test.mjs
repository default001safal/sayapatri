// The vendor's side: their inbox shows who is asking, without showing too much.
import { world, request } from './fixtures.mjs';

export default [
  ['a vendor sees who is asking: names, side, city, budget, guests', async (t) => {
    const w = await world(t);
    await t.q(`update public.weddings set bride_name = 'Aasha', groom_name = 'Rohan', planner_role = 'Bride', abroad = true, lives_in = 'United States' where id = $1`, [w.w1]);
    await request(t, w.couple, w.w1, w.vendor);
    const [r] = await t.as(w.vendorUser, `select bride_name, groom_name, planner_role, city, lives_in, budget, guests from public.my_requests()`);
    t.eq([r.bride_name, r.groom_name, r.planner_role, r.city, r.lives_in, r.budget, r.guests], ['Aasha', 'Rohan', 'Bride', 'Kathmandu', 'United States', '20-35', 300], 'request');
  }],
  ['but never their phone number', async (t) => {
    const w = await world(t);
    await request(t, w.couple, w.w1, w.vendor);
    const [r] = await t.as(w.vendorUser, `select * from public.my_requests()`);
    t.eq(Object.keys(r).some((k) => /phone/.test(k)), false, 'no phone');
  }],
  ['only requests sent to vendors you own', async (t) => {
    const w = await world(t);
    await request(t, w.couple, w.w1, w.vendor);
    t.eq((await t.as(w.couple, `select id from public.my_requests()`)).length, 0, 'the couple');
    t.eq((await t.as(w.stranger, `select id from public.my_requests()`)).length, 0, 'a stranger');
    t.eq((await t.as(w.vendorUser, `select id from public.my_requests()`)).length, 1, 'the vendor');
  }],
  ['a vendor still cannot read the wedding itself', async (t) => {
    const w = await world(t);
    await request(t, w.couple, w.w1, w.vendor);
    t.eq((await t.as(w.vendorUser, `select id from public.weddings`)).length, 0, 'weddings');
  }],
  ['a vendor sets up their own listing, unpublished', async (t) => {
    const w = await world(t);
    await t.q(`update public.launch set vendors_open = current_date`);   // Magh 1 has come
    const [v] = await t.as(w.vendorUser, `insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'new-place', 'New place', 'venue', 'Pokhara') returning published`, [w.vendorUser]);
    t.eq(v.published, false, 'starts unpublished');
    await t.fails(w.vendorUser, `insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'theirs', 'Theirs', 'venue', 'Pokhara')`, [w.stranger], /row-level/);
  }],
  ['a vendor cannot publish themselves', async (t) => {
    const w = await world(t);
    await t.fails(w.vendorUser, `update public.vendors set published = true where id = $1`, [w.draft], /permission/);
    t.eq((await t.q(`select published from public.vendors where id = $1`, [w.draft]))[0].published, false, 'still a draft');
  }],
  ['nor give themselves a verified badge', async (t) => {
    const w = await world(t);
    await t.fails(w.vendorUser, `update public.vendors set verified_in = 'Mangsir 2083' where id = $1`, [w.draft], /permission/);
  }],
  ['nor start out published and verified', async (t) => {
    const w = await world(t);
    await t.q(`update public.launch set vendors_open = current_date`);   // Magh 1 has come
    const [v] = await t.as(w.vendorUser, `insert into public.vendors (owner_id, slug, name, category, area, published, verified_in) values ($1, 'sneaky', 'Sneaky', 'venue', 'Pokhara', true, 'Kartik 2083') returning published, verified_in`, [w.vendorUser]);
    t.eq([v.published, v.verified_in], [false, null], 'insert');
  }],
  ['but can still edit their listing', async (t) => {
    const w = await world(t);
    await t.as(w.vendorUser, `update public.vendors set about = 'New words', capacity = 650 where id = $1`, [w.vendor]);
    const [v] = await t.q(`select about, capacity from public.vendors where id = $1`, [w.vendor]);
    t.eq([v.about, v.capacity], ['New words', 650], 'listing');
  }],
  ['approval still publishes them', async (t) => {
    const w = await world(t);
    await t.q(`insert into public.vendor_verifications (vendor_id, status) values ($1, 'submitted')`, [w.draft]);
    await t.as(w.admin, `select public.review_vendor($1, 'approved', null, 'Mangsir 2083')`, [w.draft]);
    t.eq((await t.q(`select published from public.vendors where id = $1`, [w.draft]))[0].published, true, 'published by review');
  }],
  ['a vendor marks their own days, and nobody else’s', async (t) => {
    const w = await world(t);
    await t.as(w.vendorUser, `insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, '2083-11-20', '2027-03-04', 'booked')`, [w.vendor]);
    const [other] = await t.q(`insert into public.vendors (slug, name, category, area, published) values ('other', 'Other', 'venue', 'Lalitpur', true) returning id`);
    await t.fails(w.vendorUser, `insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, '2083-11-20', '2027-03-04', 'booked')`, [other.id], /row-level/);
  }],
  ['a vendor submits for verification, but cannot approve it', async (t) => {
    const w = await world(t);
    await t.as(w.vendorUser, `insert into public.vendor_verifications (vendor_id, status, instagram) values ($1, 'submitted', '@draft')`, [w.draft]);
    await t.fails(w.vendorUser, `update public.vendor_verifications set status = 'approved' where vendor_id = $1`, [w.draft]);
    await t.fails(w.vendorUser, `insert into public.vendor_verifications (vendor_id, status) values ($1, 'approved')`, [w.vendor]);
  }],
  ['a vendor asked for more can fix it and send again; an approved one is settled', async (t) => {
    const w = await world(t);
    await t.as(w.vendorUser, `insert into public.vendor_verifications (vendor_id, status) values ($1, 'submitted')`, [w.draft]);
    await t.as(w.admin, `select public.review_vendor($1, 'needs_more', 'One more past wedding')`, [w.draft]);
    await t.as(w.vendorUser, `update public.vendor_verifications set instagram = '@fixed' where vendor_id = $1`, [w.draft]);
    await t.as(w.vendorUser, `update public.vendor_verifications set status = 'submitted' where vendor_id = $1`, [w.draft]);
    const [row] = await t.q(`select status, instagram from public.vendor_verifications where vendor_id = $1`, [w.draft]);
    t.eq(row.status, 'submitted', 'sent again');
    t.eq(row.instagram, '@fixed', 'with the fix');
    await t.as(w.admin, `select public.review_vendor($1, 'approved', null, 'Mangsir 2083')`, [w.draft]);
    await t.as(w.vendorUser, `update public.vendor_verifications set instagram = '@sneaky' where vendor_id = $1`, [w.draft]);
    const [after] = await t.q(`select instagram from public.vendor_verifications where vendor_id = $1`, [w.draft]);
    t.eq(after.instagram, '@fixed', 'approved stays as reviewed');
  }],
  ['a vendor’s prices keep their note', async (t) => {
    const w = await world(t);
    await t.as(w.vendorUser, `insert into public.vendor_prices (vendor_id, label, amount, unit, note) values ($1, 'Mandap', 35000, 'event', 'Optional')`, [w.vendor]);
    const [p] = await t.q(`select note from public.vendor_prices where vendor_id = $1 and label = 'Mandap'`, [w.vendor]);
    t.eq(p.note, 'Optional', 'note');
  }],
];
