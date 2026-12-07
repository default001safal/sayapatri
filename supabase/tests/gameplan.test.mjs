// The gameplan: vendor links, the waitlist, fresh calendars, category health, replacements,
// worked-together links, invitations, reminders, reports, and plan limits families can see.
import { world, request, F16 } from './fixtures.mjs';

const setPlan = (t, v, plan) => t.q(`update public.vendors set plan = $2, plan_until = '2099-01-01' where id = $1`, [v, plan]);
const book = async (t, w) => {
  const r = await request(t, w.couple, w.w1, w.vendor);
  await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [r.id]);
  await t.as(w.couple, `select public.confirm_booking($1, 400000)`, [r.id]);
  return r;
};

export default [
  // ---------- vendor links ----------
  ['anyone can ask from a vendor’s link, and only the vendor’s team reads it', async (t) => {
    const w = await world(t);
    const [{ id }] = await t.as(null, `select public.ask_from_link('garden', 'Sita', '9841000000', $1, 300, 'pasni', 'Lunch') as id`, [F16]);
    t.eq(Boolean(id), true, 'asked');
    const rows = await t.as(w.vendorUser, `select name, contact, kind from public.link_asks`);
    t.eq(rows.map((r) => [r.name, r.contact, r.kind]), [['Sita', '9841000000', 'pasni']], 'the vendor sees it');
    t.eq((await t.as(w.couple, `select id from public.link_asks`)).length, 0, 'nobody else');
    await t.fails(null, `select id from public.link_asks`, [], /permission/);
    t.eq((await t.q(`select 1 from public.notifications where user_id = $1 and kind = 'link_ask'`, [w.vendorUser])).length, 1, 'and is told');
    await t.fails(null, `select public.ask_from_link('draft', 'Sita', '9841000000')`, [], /isn’t taking requests/);
    await t.fails(null, `select public.ask_from_link('garden', 'Sita', 'hi')`, [], /phone number or an email/);
  }],
  ['a link page shows the coming saait days, and which are free', async (t) => {
    const w = await world(t);
    const [first] = await t.q(`select date_bs, date_ad::text from public.saait_days where date_ad >= current_date order by date_ad limit 1`);
    if (!first) return;   // past the published list: nothing to show
    await t.q(`insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, $2, $3, 'booked')`, [w.vendor, first.date_bs, first.date_ad]);
    const days = await t.as(null, `select date_bs, free from public.link_days('garden', 3)`);
    t.eq(days[0], { date_bs: first.date_bs, free: false }, 'the first is booked');
    t.eq((await t.as(null, `select 1 from public.link_days('draft')`)).length, 0, 'no page for a draft');
  }],
  ['a link can’t be used to flood a vendor', async (t) => {
    await world(t);
    for (let i = 0; i < 3; i++) await t.as(null, `select public.ask_from_link('garden', 'Sita', '9841000001')`);
    await t.fails(null, `select public.ask_from_link('garden', 'Sita', '9841000001')`, [], /Slow down/);
  }],

  // ---------- the waitlist ----------
  ['vendors see how many families are planning near them, by ceremony and month', async (t) => {
    const w = await world(t);
    await t.as(null, `insert into public.launch_list (contact, city, ceremony, month) values ('a@x.com', 'Kathmandu', 'wedding', '2083-11')`);
    await t.as(null, `insert into public.launch_list (contact, city, ceremony, month) values ('b@x.com', 'Pokhara', 'wedding', '2083-11')`);
    const rows = await t.as(w.vendorUser, `select ceremony, month, families from public.demand_near_me()`);
    t.eq(rows.map((r) => [r.ceremony, r.month, r.families]), [['wedding', '2083-11', 1]], 'the valley counts, Pokhara doesn’t');
    await t.fails(null, `select * from public.demand_near_me()`, [], /permission/);
  }],

  // ---------- fresh calendars ----------
  ['any change to a calendar freshens it; one tap says nothing changed', async (t) => {
    const w = await world(t);
    await t.q(`update public.vendors set archived_at = now() where id = $1`, [w.draft]);   // one business for this owner
    await t.q(`update public.vendors set calendar_updated_at = now() - interval '30 days' where id = $1`, [w.vendor]);
    await t.as(w.vendorUser, `insert into public.vendor_availability (vendor_id, date_bs, date_ad, status, note, source) values ($1, $2, '2027-02-28', 'booked', 'Sharma family, by phone', 'outside')`, [w.vendor, F16]);
    const [v] = await t.as(null, `select calendar_updated_at > now() - interval '1 minute' as fresh from public.vendors where id = $1`, [w.vendor]);
    t.eq(v.fresh, true, 'fresh after a booking');
    await t.fails(w.couple, `select note from public.vendor_availability`, [], /permission/);
    t.eq((await t.as(w.vendorUser, `select note from public.my_day_notes()`)).map((r) => r.note), ['Sharma family, by phone'], 'the vendor reads the note');
    await t.q(`update public.vendors set calendar_updated_at = now() - interval '30 days' where id = $1`, [w.vendor]);
    t.eq((await t.q(`select public.check_calendars() as n`))[0].n >= 1, true, 'the weekly check nudges');
    await t.as(w.vendorUser, `select public.confirm_calendar()`);
    const [again] = await t.q(`select calendar_updated_at > now() - interval '1 minute' as fresh from public.vendors where id = $1`, [w.vendor]);
    t.eq(again.fresh, true, 'confirmed');
  }],

  // ---------- category health ----------
  ['only admins see category health, every category in every city', async (t) => {
    const w = await world(t);
    await t.fails(w.vendorUser, `select * from public.category_health()`, [], /Admins only/);
    const rows = await t.as(w.admin, `select city, category, claimed, live from public.category_health()`);
    t.eq(rows.length, 270, '27 × 10');
    t.eq(rows.find((r) => r.city === 'Lalitpur' && r.category === 'venue').live, 1, 'the garden');
  }],

  // ---------- replacements ----------
  ['a family whose booked vendor drops out sees verified vendors free that day', async (t) => {
    const w = await world(t);
    const r = await book(t, w);
    const other = (await t.q(`insert into public.vendors (owner_id, slug, name, category, area, capacity, published, verified_in)
      values ($1, 'other-lawn', 'Other lawn', 'venue', 'Kathmandu', 800, true, 'Magh 2083') returning id`, [w.stranger]))[0].id;
    await t.q(`update public.weddings set city = 'Kathmandu' where id = $1`, [w.w1]);
    await t.fails(w.couple2, `select * from public.replacements($1)`, [r.id], /Not your plan/);
    const [{ n }] = await t.as(w.couple, `select public.vendor_dropped_out($1, 'They stopped answering') as n`, [r.id]);
    t.eq(n, 1, 'one replacement');
    t.eq((await t.as(w.couple, `select id from public.replacements($1)`, [r.id])).map((x) => x.id), [other], 'the other lawn');
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'cancelled', 'closed');
    t.eq((await t.as(w.admin, `select vendor_id from public.dropouts`)).length, 1, 'on record');
  }],

  // ---------- worked together ----------
  ['vendors name who they work with; families see it once both are live', async (t) => {
    const w = await world(t);
    const photo = (await t.q(`insert into public.vendors (owner_id, slug, name, category, area, published) values ($1, 'snaps', 'Snaps', 'photo', 'Lalitpur', true) returning id`, [w.stranger]))[0].id;
    await t.as(w.vendorUser, `insert into public.vendor_partners (vendor_id, partner_id) values ($1, $2), ($1, $3)`, [w.vendor, photo, w.draft]);
    t.eq((await t.as(null, `select partner_id from public.vendor_partners`)).map((r) => r.partner_id), [photo], 'the draft stays hidden');
    await t.fails(w.couple, `insert into public.vendor_partners (vendor_id, partner_id) values ($1, $2)`, [photo, w.vendor], /row-level security/);
  }],

  // ---------- invitations ----------
  ['an invitation page takes RSVPs, and credits vendors after the day if the family says so', async (t) => {
    const w = await world(t);
    await book(t, w);
    const [inv] = await t.as(w.couple, `insert into public.invitations (wedding_id, title, date_bs, date_ad, published) values ($1, 'Aasha & Rohan', $2, current_date + 10, true) returning slug`, [w.w1, F16]);
    const page = (await t.as(null, `select public.invitation($1) as p`, [inv.slug]))[0].p;
    t.eq([page.title, page.credits], ['Aasha & Rohan', null], 'no credits before the day');
    await t.as(null, `select public.rsvp($1, 'Mama', '9800000099', 3, true)`, [inv.slug]);
    await t.as(null, `select public.rsvp($1, 'Mama', '9800000099', 4, true)`, [inv.slug]);
    t.eq((await t.as(w.couple, `select guests from public.rsvps`)).map((r) => r.guests), [4], 'one answer, changed');
    t.eq((await t.as(w.couple2, `select guests from public.rsvps`)).length, 0, 'not another family’s');
    await t.as(w.couple, `update public.invitations set date_ad = current_date - 1, credits = true where wedding_id = $1`, [w.w1]);
    const after = (await t.as(null, `select public.invitation($1) as p`, [inv.slug]))[0].p;
    t.eq(after.credits.map((c) => c.slug), ['garden'], 'the garden is credited');
    await t.as(w.couple, `update public.invitations set published = false where wedding_id = $1`, [w.w1]);
    t.eq((await t.as(null, `select public.invitation($1) as p`, [inv.slug]))[0].p, null, 'unpublished is gone');
  }],

  // ---------- reminders ----------
  ['reminders come a fortnight ahead and the day before, to their owner only', async (t) => {
    const w = await world(t);
    await t.as(w.couple, `insert into public.reminders (kind, name, bs_month, bs_day, dates) values ('shraddha', 'Hajurba', 6, 12, array[current_date + 14, current_date + 379])`);
    t.eq((await t.as(w.couple2, `select id from public.reminders`)).length, 0, 'private');
    t.eq((await t.q(`select public.send_reminders() as n`))[0].n, 1, 'sent');
    const [n] = await t.q(`select title from public.notifications where user_id = $1 and kind = 'reminder'`, [w.couple]);
    t.eq(n.title, 'Hajurba’s shraddha is in two weeks', 'in words');
  }],

  // ---------- founding end ----------
  ['founding vendors hear a month before the free months end', async (t) => {
    const w = await world(t);
    await t.q(`update public.vendors set plan_until = current_date + 30 where id = $1`, [w.vendor]);
    t.eq((await t.q(`select public.remind_founding_end() as n`))[0].n, 1, 'one vendor, one owner');
  }],

  // ---------- reports ----------
  ['anyone can report a live listing; only admins read reports', async (t) => {
    const w = await world(t);
    await t.as(null, `select public.report_vendor($1, 'scam', 'Asked for money upfront')`, [w.vendor]);
    await t.as(w.couple, `select public.report_vendor($1, 'fake')`, [w.vendor]);
    await t.as(w.couple, `select public.report_vendor($1, 'fake')`, [w.vendor]);
    t.eq((await t.as(w.admin, `select reason from public.vendor_reports order by reason`)).map((r) => r.reason), ['fake', 'scam'], 'once a day each');
    t.eq((await t.as(w.vendorUser, `select id from public.vendor_reports`)).length, 0, 'not the vendor');
  }],

  // ---------- plans, as families see them ----------
  ['past Free’s 8 photos, families see the first 8; the vendor sees them all', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'pro');
    for (let n = 0; n < 10; n++) await t.as(w.vendorUser, `insert into public.vendor_photos (vendor_id, storage_path, sort) values ($1, $2, $3)`, [w.vendor, `${w.vendor}/${n}.jpg`, n]);
    await setPlan(t, w.vendor, 'free');
    t.eq((await t.as(null, `select id from public.vendor_photos`)).length, 8, 'families: 8');
    t.eq((await t.as(w.vendorUser, `select id from public.vendor_photos where vendor_id = $1`, [w.vendor])).length, 10, 'the vendor: 10');
  }],

  // ---------- Mala and extra trades ----------
  ['Mala finds a venue that caters when the family needs catering', async (t) => {
    const w = await world(t);
    await setPlan(t, w.vendor, 'premium');
    await t.q(`update public.weddings set needs = '{catering}', city = 'Lalitpur' where id = $1`, [w.w1]);
    const none = (await t.as(w.couple, `select public.mala_candidates($1, $2) as c`, [w.w1, F16]))[0].c;
    t.eq(none.length, 0, 'not yet');
    await t.as(w.vendorUser, `insert into public.vendor_categories (vendor_id, category) values ($1, 'catering')`, [w.vendor]);
    const some = (await t.as(w.couple, `select public.mala_candidates($1, $2) as c`, [w.w1, F16]))[0].c;
    t.eq(some.map((c) => [c.name, c.category]), [['Garden lawn', 'catering']], 'under catering');
  }],
];
