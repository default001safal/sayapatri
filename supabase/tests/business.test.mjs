// Business and the limits the database keeps: photos and packages per plan, spaces with their own
// calendars, branches, more trades, and a team signed in to one business.
import { world, request, F16 } from './fixtures.mjs';

const setPlan = (t, v, plan, extra = {}) =>
  t.q(`update public.vendors set plan = $2, plan_until = '2099-01-01', extra_spaces = $3, extra_branches = $4, extra_categories = $5 where id = $1`,
    [v, plan, extra.spaces ?? 0, extra.branches ?? 0, extra.categories ?? 0]);
const person = async (t, phone) => (await t.q(`insert into auth.users (phone) values ($1) returning id`, [phone]))[0].id;
const photo = (t, uid, v, n) => t.as(uid, `insert into public.vendor_photos (vendor_id, storage_path, sort) values ($1, $2, $3)`, [v, `${v}/${n}.jpg`, n]);

export default [
  // ---------- limits ----------
  ['Free holds 8 photos and 2 packages; the database refuses the next one', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'free');
    for (let n = 0; n < 8; n++) await photo(t, w.vendorUser, w.vendor, n);
    await t.fails(w.vendorUser, `insert into public.vendor_photos (vendor_id, storage_path) values ($1, 'x/9.jpg')`, [w.vendor], /plan_limit:photos:8/);
    await t.as(w.vendorUser, `insert into public.vendor_packages (vendor_id, name, price) values ($1, 'Second', 1000)`, [w.vendor]);
    await t.fails(w.vendorUser, `insert into public.vendor_packages (vendor_id, name, price) values ($1, 'Third', 1000)`, [w.vendor], /plan_limit:packages:2/);
    await setPlan(t, w.vendor, 'pro');
    await photo(t, w.vendorUser, w.vendor, 9);
    await t.as(w.vendorUser, `insert into public.vendor_packages (vendor_id, name, price) values ($1, 'Third', 1000)`, [w.vendor]);
  }],
  ['a paid plan past its end date counts as Free', async (t) => {
    const w = await world(t);
    await t.q(`update public.vendors set plan = 'business', plan_until = current_date - 1 where id = $1`, [w.vendor]);
    const [a] = await t.as(w.vendorUser, `select plan, spaces, logins from public.vendor_allowance($1)`, [w.vendor]);
    t.eq([a.plan, a.spaces, a.logins], ['free', 0, 1], 'free limits');
  }],
  ['a vendor cannot buy themselves extras', async (t) => {
    const w = await world(t);
    await t.fails(w.vendorUser, `update public.vendors set extra_spaces = 9 where id = $1`, [w.vendor], /permission/);
    const [v] = await t.q(`select extra_spaces from public.vendors where id = $1`, [w.vendor]);
    t.eq(v.extra_spaces, 0, 'unchanged');
  }],

  // ---------- spaces, branches, trades ----------
  ['Business has two spaces with their own calendars; a third needs an extra', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'business');
    const add = (name) => t.as(w.vendorUser, `insert into public.vendor_spaces (vendor_id, name, capacity) values ($1, $2, 300) returning id`, [w.vendor, name]);
    const [lawn] = await add('Lawn');
    await add('Banquet');
    await t.fails(w.vendorUser, `insert into public.vendor_spaces (vendor_id, name) values ($1, 'Terrace')`, [w.vendor], /plan_limit:spaces:2/);
    await setPlan(t, w.vendor, 'business', { spaces: 1 });
    await add('Terrace');
    await t.as(w.vendorUser, `insert into public.space_availability (space_id, date_bs, date_ad, status) values ($1, $2, '2027-02-28', 'booked')`, [lawn.id, F16]);
    const days = await t.as(null, `select s.name, a.status from public.space_availability a join public.vendor_spaces s on s.id = a.space_id`);
    t.eq(days.map((d) => [d.name, d.status]), [['Lawn', 'booked']], 'families see the day');
    await t.fails(w.couple, `insert into public.space_availability (space_id, date_bs, date_ad) values ($1, $2, '2027-02-28')`, [lawn.id, F16], /row-level security/);
  }],
  ['Free and Pro have no extra spaces or branches', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'pro');
    await t.fails(w.vendorUser, `insert into public.vendor_spaces (vendor_id, name) values ($1, 'Lawn')`, [w.vendor], /plan_limit:spaces:0/);
    await t.fails(w.vendorUser, `insert into public.vendor_branches (vendor_id, area) values ($1, 'Pokhara')`, [w.vendor], /plan_limit:branches:0/);
  }],
  ['more trades: Premium one more, Business two more, never the main one again', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'premium');
    await t.fails(w.vendorUser, `insert into public.vendor_categories (vendor_id, category) values ($1, 'venue')`, [w.vendor], /main trade/);
    await t.as(w.vendorUser, `insert into public.vendor_categories (vendor_id, category) values ($1, 'catering')`, [w.vendor]);
    await t.fails(w.vendorUser, `insert into public.vendor_categories (vendor_id, category) values ($1, 'decor')`, [w.vendor], /plan_limit:categories:1/);
    await setPlan(t, w.vendor, 'business');
    await t.as(w.vendorUser, `insert into public.vendor_categories (vendor_id, category) values ($1, 'decor')`, [w.vendor]);
  }],
  ['past the allowance, extras stop showing to families but stay for the team', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'business');
    await t.as(w.vendorUser, `insert into public.vendor_branches (vendor_id, area, place) values ($1, 'Pokhara', 'Lakeside')`, [w.vendor]);
    await t.as(w.vendorUser, `insert into public.vendor_categories (vendor_id, category) values ($1, 'catering')`, [w.vendor]);
    const seen = async (uid) => [
      (await t.as(uid, `select area from public.vendor_branches`)).length,
      (await t.as(uid, `select category from public.vendor_categories`)).length,
    ];
    t.eq(await seen(null), [1, 1], 'on Business, families see both');
    await setPlan(t, w.vendor, 'pro');
    t.eq(await seen(null), [0, 0], 'on Pro, neither');
    t.eq(await seen(w.vendorUser), [1, 1], 'the vendor still has them');
  }],
  ['a draft vendor’s extras are hidden from everyone else', async (t) => {
    const w = await world(t);
    await setPlan(t, w.draft, 'business');
    await t.as(w.vendorUser, `insert into public.vendor_spaces (vendor_id, name) values ($1, 'Studio')`, [w.draft]);
    t.eq((await t.as(w.couple, `select id from public.vendor_spaces`)).length, 0, 'not live yet');
  }],

  // ---------- the team ----------
  ['the owner invites a teammate, who then works the business', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'business');
    await t.q(`update public.vendors set archived_at = now() where id = $1`, [w.draft]);   // one business for this owner
    const r = await request(t, w.couple, w.w1, w.vendor);
    const [{ code }] = await t.as(w.vendorUser, `select public.invite_teammate() as code`);
    t.eq(/^[A-Z0-9]{6}$/.test(code), true, 'a six-letter code');
    const mate = await person(t, '+9779812345678');
    const [{ v }] = await t.as(mate, `select public.join_team($1) as v`, [code.toLowerCase()]);
    t.eq(v, w.vendor, 'joined');
    const [{ id }] = await t.as(mate, `select public.my_vendor_id() as id`);
    t.eq(id, w.vendor, 'it is their business in the app');
    t.eq((await t.as(mate, `select id from public.my_requests()`)).map((x) => x.id), [r.id], 'sees the request');
    await t.as(mate, `insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, '2083-11-25', '2027-03-09', 'booked')`, [w.vendor]);
    await t.as(mate, `update public.vendors set about = 'Edited by the team' where id = $1`, [w.vendor]);
    const team = await t.as(mate, `select is_owner, is_me, active, phone_end from public.my_team()`);
    t.eq(team.map((m) => [m.is_owner, m.is_me, m.active]), [[true, false, true], [false, true, true]], 'owner first, then them');
    t.eq(team[1].phone_end, '678', 'only the last three digits');
    // Owner only
    t.eq((await t.as(mate, `select * from public.vendor_verifications`)).length, 0, 'no verification papers');
    await t.fails(mate, `select public.invite_teammate()`, [], /Only the owner/);
    await t.fails(mate, `select public.join_team($1)`, [code], /doesn’t work/);
  }],
  ['Free has one login, so no invites; a code works once and only for a week', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'free');
    await t.q(`update public.vendors set archived_at = now() where id = $1`, [w.draft]);
    await t.fails(w.vendorUser, `select public.invite_teammate()`, [], /plan_limit:logins:1/);
    await setPlan(t, w.vendor, 'pro');
    const [{ code }] = await t.as(w.vendorUser, `select public.invite_teammate() as code`);
    await t.q(`update public.team_invites set expires_at = now() - interval '1 minute' where code = $1`, [code]);
    const mate = await person(t, '+9779812345670');
    await t.fails(mate, `select public.join_team($1)`, [code], /doesn’t work/);
  }],
  ['someone with their own business can’t join another', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'business');
    await t.q(`update public.vendors set archived_at = now() where id = $1`, [w.draft]);
    const [{ code }] = await t.as(w.vendorUser, `select public.invite_teammate() as code`);
    const other = await person(t, '+9779812345671');
    await t.q(`insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'other', 'Other', 'photo', 'Kathmandu')`, [other]);
    await t.fails(other, `select public.join_team($1)`, [code], /its own business/);
  }],
  ['on a smaller plan, teammates past its logins lose access until it’s renewed', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'business');
    await t.q(`update public.vendors set archived_at = now() where id = $1`, [w.draft]);
    const mates = [];
    for (const n of [1, 2]) {
      const [{ code }] = await t.as(w.vendorUser, `select public.invite_teammate() as code`);
      const m = await person(t, `+97798000001${n}0`);
      await t.as(m, `select public.join_team($1)`, [code]);
      // One transaction has one now(); space them out the way real days would.
      await t.q(`update public.vendor_members set added_at = now() + make_interval(mins => $2) where user_id = $1`, [m, n]);
      mates.push(m);
    }
    await setPlan(t, w.vendor, 'pro');   // two logins: the owner and the first teammate
    const has = async (m) => (await t.as(m, `select public.my_vendor_id() as id`))[0].id;
    t.eq([await has(mates[0]), await has(mates[1])], [w.vendor, null], 'only the first');
    t.eq((await t.as(w.vendorUser, `select active from public.my_team()`)).map((m) => m.active), [true, true, false], 'the owner sees who is paused');
    await t.as(w.vendorUser, `select public.remove_teammate($1)`, [mates[0]]);
    t.eq(await has(mates[1]), w.vendor, 'removing one makes room');
  }],

  // ---------- automated, not a person ----------
  ['a quote a family hasn’t answered in three days nudges them, once, on Premium and Business', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `select public.send_quote($1, $2::jsonb)`, [r.id, JSON.stringify({ lines: [{ label: 'Classic', amount: 540000 }], advance_pct: 20, total: 540000 })]);
    t.eq((await t.q(`select public.nudge_quotes() as n`))[0].n, 0, 'not yet');
    await t.q(`alter table public.requests disable trigger set_updated_at`);
    await t.q(`update public.requests set updated_at = now() - interval '4 days' where id = $1`, [r.id]);
    await setPlan(t, w.vendor, 'pro');
    t.eq((await t.q(`select public.nudge_quotes() as n`))[0].n, 0, 'not on Pro');
    await setPlan(t, w.vendor, 'business');
    t.eq((await t.q(`select public.nudge_quotes() as n`))[0].n, 1, 'on Business');
    t.eq((await t.q(`select public.nudge_quotes() as n`))[0].n, 0, 'only once');
    await t.q(`alter table public.requests enable trigger set_updated_at`);
    t.eq((await t.q(`select 1 from public.notifications where user_id = $1 and kind = 'quote_waiting'`, [w.couple])).length, 1, 'the family has it');
  }],
  ['a new request reaches every teammate who can sign in', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'business');
    await t.q(`update public.vendors set archived_at = now() where id = $1`, [w.draft]);
    const [{ code }] = await t.as(w.vendorUser, `select public.invite_teammate() as code`);
    const mate = await person(t, '+9779812345679');
    await t.as(mate, `select public.join_team($1)`, [code]);
    await request(t, w.couple, w.w1, w.vendor);
    const who = await t.q(`select user_id from public.notifications where user_id = any($1)`, [[w.vendorUser, mate]]);
    t.eq(new Set(who.map((n) => n.user_id)).size, 2, 'owner and teammate');
  }],

  ['a venue is free on a day while any of its spaces is, and works the city of its branch', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'business');
    await t.q(`insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, $2, '2027-02-28', 'booked')`, [w.vendor, F16]);
    const free = async () => (await t.as(null, `select public.vendor_free_on($1, $2) as f`, [w.vendor, F16]))[0].f;
    t.eq(await free(), false, 'main calendar booked, no spaces');
    const [hall] = await t.as(w.vendorUser, `insert into public.vendor_spaces (vendor_id, name) values ($1, 'Banquet') returning id`, [w.vendor]);
    t.eq(await free(), true, 'the banquet is open');
    await t.as(w.vendorUser, `insert into public.space_availability (space_id, date_bs, date_ad, status) values ($1, $2, '2027-02-28', 'booked')`, [hall.id, F16]);
    t.eq(await free(), false, 'and now it is not');
    const serves = async (city) => (await t.q(`select public.vendor_serves(v, 'NP', $2) as s from public.vendors v where id = $1`, [w.vendor, city]))[0].s;
    t.eq(await serves('Pokhara'), false, 'not Pokhara yet');
    await t.as(w.vendorUser, `insert into public.vendor_branches (vendor_id, area) values ($1, 'Pokhara')`, [w.vendor]);
    t.eq(await serves('Pokhara'), true, 'with a branch there');
    await setPlan(t, w.vendor, 'pro');
    t.eq(await serves('Pokhara'), false, 'not once the plan has no branches');
  }],
];
