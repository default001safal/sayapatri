// The launch plan: founding vendors, plans nobody can set for themselves, the launch dates,
// the opening-day list, nudges for unanswered requests, and a vendor's own numbers.
import { world, request } from './fixtures.mjs';

const newVendorUser = async (t, phone) => (await t.q(`insert into auth.users (phone, raw_user_meta_data) values ($1, '{"role":"vendor"}') returning id`, [phone]))[0].id;

export default [
  ['the first businesses with an owner are founding vendors, on Premium until the founding date (venues on Business)', async (t) => {
    const w = await world(t);
    const rows = await t.q(`select id, founding_no, plan, plan_until::text from public.vendors where id = any($1) order by founding_no`, [[w.vendor, w.draft]]);
    t.eq(rows.map((r) => [r.founding_no, r.plan, r.plan_until]), [[1, 'business', '2027-07-17'], [2, 'premium', '2027-07-17']], 'places 1 (a venue) and 2');
    const [left] = await t.as(null, `select public.founding_left() as n`);
    t.eq(left.n, 998, 'anyone can see how many are left');
  }],
  ['a vendor cannot put themselves on a plan, at sign-up or after', async (t) => {
    const w = await world(t);
    await t.fails(w.vendorUser, `update public.vendors set plan = 'premium', plan_until = '2099-01-01' where id = $1`, [w.vendor], /permission/);
    const u = await newVendorUser(t, '+9779800000077');
    await t.q(`update public.launch set vendors_open = current_date`);   // Magh 1 has come
    const [made] = await t.as(u, `insert into public.vendors (owner_id, slug, name, category, area, plan, plan_until, founding_no)
      values ($1, 'cheeky', 'Cheeky studio', 'photo', 'Kathmandu', 'premium', '2099-01-01', 1) returning founding_no, plan, plan_until::text`, [u]);
    t.eq([made.founding_no, made.plan, made.plan_until], [3, 'premium', '2027-07-17'], 'gets the next place and the real date, not what it sent');
  }],
  ['once the places are gone, new businesses start on Free', async (t) => {
    await world(t);
    await t.q(`update public.launch set founding_cap = 2`);
    const u = await newVendorUser(t, '+9779800000078');
    const [v] = await t.q(`insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'late', 'Late studio', 'photo', 'Kathmandu') returning founding_no, plan`, [u]);
    t.eq([v.founding_no, v.plan], [null, 'free'], 'free, no place');
    const [left] = await t.as(null, `select public.founding_left() as n`);
    t.eq(left.n, 0, 'none left');
  }],
  ['a listing we made takes the next place when its owner claims it', async (t) => {
    await world(t);
    const [l] = await t.q(`select * from public.add_listing('Lokta Press', 'cards', 'Kathmandu', null, 'NP', null, 'Ramesh, WhatsApp')`);
    const id = l.vendor_id ?? l.id;
    const [before] = await t.q(`select founding_no, plan from public.vendors where id = $1`, [id]);
    t.eq([before.founding_no, before.plan], [null, 'free'], 'unclaimed: no place');
    const u = await newVendorUser(t, '+9779800000079');
    await t.q(`update public.vendors set owner_id = $1 where id = $2`, [u, id]);
    const [after] = await t.q(`select founding_no, plan from public.vendors where id = $1`, [id]);
    t.eq([after.founding_no, after.plan], [3, 'premium'], 'claimed: place 3');
  }],
  ['anyone reads the launch dates; only an admin changes them', async (t) => {
    const w = await world(t);
    const [l] = await t.as(null, `select couples_open::text, vendors_open::text, founding_cap from public.launch`);
    t.eq([l.vendors_open, l.couples_open, l.founding_cap], ['2027-01-15', '2027-02-13', 1000], 'Magh 1 and Falgun 1, 2083');
    await t.as(w.couple, `update public.launch set couples_open = '2026-01-01'`);
    const [same] = await t.q(`select couples_open::text from public.launch`);
    t.eq(same.couples_open, '2027-02-13', 'a couple changes nothing');
    await t.as(w.admin, `update public.launch set couples_open = '2027-02-01'`);
    const [moved] = await t.q(`select couples_open::text from public.launch`);
    t.eq(moved.couples_open, '2027-02-01', 'an admin moves it');
  }],
  ['anyone can join the opening-day list; nobody but an admin reads it', async (t) => {
    const w = await world(t);
    await t.as(null, `insert into public.launch_list (contact, city) values ('aasha@example.com', 'Pokhara')`);
    await t.fails(null, `select contact from public.launch_list`, [], /permission/);
    t.eq((await t.as(w.couple, `select contact from public.launch_list`)).length, 0, 'not a couple');
    t.eq((await t.as(w.admin, `select contact from public.launch_list`)).length, 1, 'an admin sees it');
  }],
  ['a request nobody has answered in two hours nudges the vendor, once', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    t.eq((await t.q(`select public.nudge_unanswered() as n`))[0].n, 0, 'not yet');
    await t.q(`update public.requests set created_at = now() - interval '3 hours' where id = $1`, [r.id]);
    t.eq((await t.q(`select public.nudge_unanswered() as n`))[0].n, 1, 'after two hours');
    t.eq((await t.q(`select public.nudge_unanswered() as n`))[0].n, 0, 'only once');
    const notes = await t.q(`select title from public.notifications where user_id = $1 and kind = 'request_waiting'`, [w.vendorUser]);
    t.eq(notes.length, 1, 'the vendor has one nudge');
    await t.fails(w.vendorUser, `select public.nudge_unanswered()`, [], /permission/);
  }],
  ['a vendor sees what Sayapatri brought them, and only their own', async (t) => {
    const w = await world(t);
    for (let i = 0; i < 2; i++) {
      await t.q(`insert into public.events (device, app, name, props) values ('device-abcdef', 'couple', 'vendor_viewed', jsonb_build_object('vendor', $1::text))`, [w.vendor]);
    }
    await t.q(`insert into public.shortlist (wedding_id, vendor_id) values ($1, $2)`, [w.w1, w.vendor]);
    await request(t, w.couple, w.w1, w.vendor);
    const [s] = await t.as(w.vendorUser, `select * from public.my_vendor_stats(30)`);
    t.eq([Number(s.views), Number(s.saves), Number(s.requests), Number(s.replied), Number(s.booked)], [2, 1, 1, 0, 0], 'views, saves, a request');
    const [none] = await t.as(w.couple, `select * from public.my_vendor_stats(30)`);
    t.eq(Number(none.views), 0, 'a couple has no numbers');
    await t.fails(null, `select * from public.my_vendor_stats(30)`, [], /permission/);
  }],
];
