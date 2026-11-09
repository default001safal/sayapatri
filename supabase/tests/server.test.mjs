// Search, account deletion, notifications, admin review and the scheduled jobs.
import { world, request, F11, F16, F20 } from './fixtures.mjs';

const QUOTE = JSON.stringify({ lines: [{ label: 'Classic', amount: 540000 }], advance_pct: 20, total: 540000 });

/** Two photographers and a small venue, alongside the fixture's garden lawn. */
async function moreVendors(t, w) {
  const add = async (slug, name, category, extra = {}) => (await t.q(
    `insert into public.vendors (slug, name, category, area, capacity, about, published) values ($1, $2, $3, $4, $5, $6, true) returning id`,
    [slug, name, category, extra.area ?? 'Kathmandu', extra.capacity ?? null, extra.about ?? null]))[0].id;
  const himal = await add('himal', 'Himal wedding films', 'photo', { about: 'Cinematic films and same-day edits' });
  const frames = await add('frames', 'Frames by Sujan', 'photo', { area: 'Lalitpur' });
  const tiny = await add('tiny', 'Tiny hall', 'venue', { capacity: 80 });
  await t.q(`insert into public.vendor_prices (vendor_id, label, amount, unit, sort) values
    ($1, 'Per day', 72000, 'day', 0), ($1, 'Same-day edit', 25000, null, 1),
    ($2, 'Per day', 47500, 'day', 0), ($3, 'Per plate', 900, 'plate', 0)`, [himal, frames, tiny]);
  // Himal is booked on Falgun 11; Frames is free on all three.
  await t.q(`insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, $2, '2027-02-23', 'booked')`, [himal, F11]);
  return { himal, frames, tiny };
}

const search = (t, args) => t.as(null, `select slug, from_amount, free_dates, free_count from public.search_vendors($1, $2, $3, $4, $5)`,
  [args.q ?? '', args.category ?? null, args.dates ?? [], args.guests ?? 300, args.area ?? null]);

export default [
  // ---------- Search ----------
  ['search · "photographer" means the photo category', async (t) => {
    const w = await world(t); await moreVendors(t, w);
    const rows = await search(t, { q: 'photographer' });
    t.eq(rows.map((r) => r.slug).sort(), ['frames', 'himal'], 'photographers');
  }],
  ['search · free on the most of your dates comes first', async (t) => {
    const w = await world(t); await moreVendors(t, w);
    const rows = await search(t, { q: 'photographer', dates: [F11, F16, F20] });
    t.eq(rows.map((r) => [r.slug, r.free_count]), [['frames', 3], ['himal', 2]], 'order');
    t.eq(rows[1].free_dates, [F16, F20], 'Himal’s free dates');
  }],
  ['search · a draft vendor never shows up', async (t) => {
    const w = await world(t);
    const rows = await search(t, { q: 'photographer' });
    t.eq(rows.some((r) => r.slug === 'draft'), false, 'draft hidden');
  }],
  ['search · a venue too small for the guests is left out', async (t) => {
    const w = await world(t); await moreVendors(t, w);
    t.eq((await search(t, { category: 'venue', guests: 300 })).map((r) => r.slug), ['garden'], '300 guests');
    t.eq((await search(t, { category: 'venue', guests: 60 })).map((r) => r.slug).sort(), ['garden', 'tiny'], '60 guests');
  }],
  ['search · other words match names and descriptions by prefix', async (t) => {
    const w = await world(t); await moreVendors(t, w);
    t.eq((await search(t, { q: 'gard' })).map((r) => r.slug), ['garden'], 'name prefix');
    t.eq((await search(t, { q: 'cinematic films' })).map((r) => r.slug), ['himal'], 'description');
    t.eq((await search(t, { q: 'photographer', area: 'Lalitpur' })).map((r) => r.slug), ['frames'], 'area');
  }],
  ['search · a style word picks the category and narrows it', async (t) => {
    const w = await world(t); await moreVendors(t, w);
    t.eq((await search(t, { q: 'lawn' })).map((r) => r.slug), ['garden'], '"lawn" is a venue, and only the lawn');
    t.eq((await search(t, { q: 'hotel' })).length, 0, 'no hotel among these venues');
  }],
  ['search · punctuation and odd input don’t break it', async (t) => {
    const w = await world(t);
    await search(t, { q: "garden's & (lawn) | !!" });
    await search(t, { q: '   ' });
  }],
  ['prices · read the way the app reads them', async (t) => {
    const w = await world(t); const v = await moreVendors(t, w);
    const from = async (id, g) => (await t.q(`select public.vendor_from_amount($1, $2) as n`, [id, g]))[0].n;
    t.eq(await from(w.vendor, 300), 540000, 'a plate package × guests');
    t.eq(await from(v.himal, 300), 144000, 'a photographer for two days, not the add-on');
    t.eq(await from(v.tiny, 60), 54000, 'a per-plate venue × guests');
  }],
  ['dates · a BS key reads as people say it', async (t) => {
    t.eq((await t.q(`select public.bs_label('2083-11-16') as l`))[0].l, 'Falgun 16', 'label');
  }],

  // ---------- Deleting an account ----------
  ['delete · a couple’s wedding and requests go with them', async (t) => {
    const w = await world(t);
    await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.couple, `select public.delete_my_account()`);
    t.eq((await t.q(`select count(*)::int as n from public.weddings where owner_id = $1`, [w.couple]))[0].n, 0, 'weddings');
    t.eq((await t.q(`select count(*)::int as n from public.requests where wedding_id = $1`, [w.w1]))[0].n, 0, 'requests');
    t.eq((await t.q(`select count(*)::int as n from auth.users where id = $1`, [w.couple]))[0].n, 0, 'user');
  }],
  ['delete · a vendor’s listing goes dark, not gone', async (t) => {
    const w = await world(t);
    await t.as(w.vendorUser, `select public.delete_my_account()`);
    const [v] = await t.q(`select published, owner_id from public.vendors where id = $1`, [w.vendor]);
    t.eq([v.published, v.owner_id], [false, null], 'vendor');
  }],
  ['delete · the other side keeps their half of the conversation', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'We are free!')`, [r.id, w.vendorUser]);
    await t.as(w.vendorUser, `select public.delete_my_account()`);
    const rows = await t.as(w.couple, `select body, sender_id from public.messages where request_id = $1`, [r.id]);
    t.eq(rows.map((m) => [m.body, m.sender_id]), [['We are free!', null]], 'message survives');
  }],
  ['delete · nobody can delete an account while signed out', async (t) => {
    await world(t);
    await t.fails(null, `select public.delete_my_account()`, [], /permission|sign in/i);
  }],

  // ---------- Notifications ----------
  ['notify · a new request tells the vendor', async (t) => {
    const w = await world(t);
    await request(t, w.couple, w.w1, w.vendor);
    const rows = await t.as(w.vendorUser, `select kind, title from public.notifications`);
    t.eq(rows.map((n) => [n.kind, n.title]), [['request', 'New request for Falgun 16']], 'vendor inbox');
    t.eq((await t.as(w.couple, `select id from public.notifications`)).length, 0, 'not the couple');
  }],
  ['notify · a message tells the other side, not the sender', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'Namaste! We are free.')`, [r.id, w.vendorUser]);
    const couple = await t.as(w.couple, `select kind, title, body from public.notifications`);
    t.eq(couple.map((n) => [n.kind, n.title, n.body]), [['message', 'Garden lawn', 'Namaste! We are free.']], 'couple inbox');
    t.eq((await t.as(w.vendorUser, `select id from public.notifications where kind = 'message'`)).length, 0, 'sender not told');
  }],
  ['notify · a hold, a quote and a booking each reach the right people', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `select public.send_quote($1, $2::jsonb)`, [r.id, QUOTE]);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [r.id]);
    await t.as(w.couple, `select public.confirm_booking($1)`, [r.id]);
    const couple = (await t.as(w.couple, `select kind from public.notifications order by created_at, kind`)).map((n) => n.kind);
    const vendor = (await t.as(w.vendorUser, `select kind from public.notifications order by created_at, kind`)).map((n) => n.kind);
    t.eq(couple.sort(), ['held', 'quote'], 'couple — they booked it themselves, so no "booked" for them');
    t.eq(vendor.sort(), ['booked', 'request'], 'vendor');
  }],
  ['notify · turning replies off keeps them in the app but off the lock screen', async (t) => {
    const w = await world(t);
    await t.q(`update public.profiles set notify_replies = false where id = $1`, [w.vendorUser]);
    await request(t, w.couple, w.w1, w.vendor);
    const [n] = await t.as(w.vendorUser, `select push from public.notifications`);
    t.eq(n.push, false, 'push');
  }],
  ['notify · you read your own notifications and can only mark them read', async (t) => {
    const w = await world(t);
    await request(t, w.couple, w.w1, w.vendor);
    t.eq((await t.as(w.stranger, `select id from public.notifications`)).length, 0, 'stranger');
    const [n] = await t.as(w.vendorUser, `select id from public.notifications`);
    await t.as(w.vendorUser, `update public.notifications set read_at = now() where id = $1`, [n.id]);
    await t.fails(w.vendorUser, `update public.notifications set title = 'x' where id = $1`, [n.id], /permission/);
  }],
  ['notify · devices are your own', async (t) => {
    const w = await world(t);
    await t.as(w.couple, `insert into public.devices (token, user_id, platform) values ('ExponentPushToken[a]', $1, 'ios')`, [w.couple]);
    await t.fails(w.couple, `insert into public.devices (token, user_id, platform) values ('ExponentPushToken[b]', $1, 'ios')`, [w.stranger], /row-level/);
    t.eq((await t.as(w.stranger, `select token from public.devices`)).length, 0, 'stranger');
  }],
  ['notify · a hold ending in two days is remembered once', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [r.id]);
    await t.q(`update public.requests set hold_until = now() + interval '30 hours' where id = $1`, [r.id]);
    t.eq((await t.q(`select public.remind_expiring_holds() as n`))[0].n, 1, 'first run');
    t.eq((await t.q(`select public.remind_expiring_holds() as n`))[0].n, 0, 'second run');
    t.eq((await t.as(w.couple, `select kind from public.notifications where kind = 'hold_ending'`)).length, 1, 'couple told');
  }],
  ['jobs · nobody can run the jobs from the app', async (t) => {
    const w = await world(t);
    await t.fails(w.couple, `select public.expire_holds()`, [], /permission/);
    await t.fails(w.couple, `select public.remind_expiring_holds()`, [], /permission/);
  }],

  // ---------- Admin review ----------
  ['review · only admins see the queue', async (t) => {
    const w = await world(t);
    await t.q(`insert into public.vendor_verifications (vendor_id, status, instagram, submitted_at) values ($1, 'submitted', '@notlive', now())`, [w.draft]);
    await t.fails(w.vendorUser, `select * from public.review_queue()`, [], /admins only/i);
    const rows = await t.as(w.admin, `select vendor_name, instagram, owner_phone from public.review_queue()`);
    t.eq(rows.map((r) => [r.vendor_name, r.instagram, r.owner_phone]), [['Not live yet', '@notlive', '+9779800000003']], 'queue');
  }],
  ['review · approving publishes the vendor and tells them', async (t) => {
    const w = await world(t);
    await t.q(`insert into public.vendor_verifications (vendor_id, status) values ($1, 'submitted')`, [w.draft]);
    await t.as(w.admin, `select public.review_vendor($1, 'approved', null, 'Mangsir 2083')`, [w.draft]);
    t.eq((await t.q(`select published from public.vendors where id = $1`, [w.draft]))[0].published, true, 'published');
    t.eq((await t.as(w.vendorUser, `select title from public.notifications where kind = 'verification'`)).map((n) => n.title), ['You’re verified'], 'told');
  }],
  ['review · asking for more needs to say what', async (t) => {
    const w = await world(t);
    await t.q(`insert into public.vendor_verifications (vendor_id, status) values ($1, 'submitted')`, [w.draft]);
    await t.fails(w.admin, `select public.review_vendor($1, 'needs_more', '  ')`, [w.draft], /missing/i);
    await t.as(w.admin, `select public.review_vendor($1, 'needs_more', 'Add photos from a past wedding')`, [w.draft]);
    t.eq((await t.as(w.vendorUser, `select body from public.notifications where kind = 'verification'`)).map((n) => n.body), ['Add photos from a past wedding'], 'told what');
  }],
];
