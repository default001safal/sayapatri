// Launch prep: invites and claiming, reviews, a private owner, archiving, rates, events.
import { world, request, F16 } from './fixtures.mjs';

// A booking for w1 with the garden lawn on F16, and the day moved into the past.
async function pastBooking(t, w) {
  const r = await request(t, w.couple, w.w1, w.vendor);
  await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [r.id]);
  await t.as(w.couple, `select public.confirm_booking($1, 400000)`, [r.id]);
  await t.q(`update public.lagan_dates set date_ad = current_date - 3 where wedding_id = $1 and date_bs = $2`, [w.w1, F16]);
  await t.q(`update public.weddings set bride_name = 'Aasha', groom_name = 'Rohan' where id = $1`, [w.w1]);
  return r;
}

// An unowned listing and its code, added the way the import script does it.
const addListing = async (t, name = 'Lokta Press', country = 'NP') =>
  (await t.q(`select * from public.add_listing($1, 'cards', 'Kathmandu', null, $2, null, 'Ramesh, WhatsApp')`, [name, country]))[0];

export default [
  // ---------- signing up ----------
  ['a profile that failed at sign-up is made on the next call, never as an admin', async (t) => {
    const [u] = await t.q(`insert into auth.users (phone, raw_user_meta_data) values ('+9779811111111', '{"role":"admin"}') returning id`);
    await t.q(`delete from public.profiles where id = $1`, [u.id]);
    const [p] = await t.as(u.id, `select id, role from public.ensure_my_profile()`);
    t.eq([p.id, p.role], [u.id, 'couple'], 'made as a couple');
    const [again] = await t.as(u.id, `select role from public.ensure_my_profile()`);
    t.eq(again.role, 'couple', 'and only once');
  }],
  ['sign-up still works when the profile insert would fail', async (t) => {
    await t.q(`create or replace function pg_temp.boom() returns trigger language plpgsql as $$ begin raise exception 'boom'; end $$`);
    await t.q(`create trigger boom before insert on public.profiles for each row execute function pg_temp.boom()`);
    const [u] = await t.q(`insert into auth.users (phone) values ('+9779822222222') returning id`);
    t.eq(Boolean(u.id), true, 'the account exists');
    await t.q(`drop trigger boom on public.profiles`);
    const [p] = await t.as(u.id, `select role from public.ensure_my_profile()`);
    t.eq(p.role, 'couple', 'and gets its profile later');
  }],

  // ---------- B6: the owner is private ----------
  ['nobody can read who owns a listing', async (t) => {
    const w = await world(t);
    await t.fails(null, `select owner_id from public.vendors`, [], /permission/);
    await t.fails(w.couple, `select owner_id from public.vendors`, [], /permission/);
    await t.fails(w.vendorUser, `select owner_id from public.vendors where id = $1`, [w.vendor], /permission/);
    await t.fails(w.couple, `select * from public.vendors`, [], /permission/);
  }],
  ['but everything else on a listing reads as before', async (t) => {
    const w = await world(t);
    const rows = await t.as(null, `select id, slug, name, category, area, country, currency, reach, rating, review_count from public.vendors`);
    t.eq(rows.map((r) => r.slug), ['garden'], 'anon sees the published one');
    const mine = await t.as(w.vendorUser, `select id, published from public.vendors order by slug`);
    t.eq(mine.length, 2, 'the owner still sees their draft');
  }],
  ['someone browsing without an account can load the catalogue the app asks for', async (t) => {
    // The couple app opens to everyone now: Home, Discover and vendor pages read these as anon.
    await world(t);
    const rows = await t.as(null, `select id, slug, name, category, area, place, kind, capacity, about, film, verified_in, reply_minutes,
      country, currency, reach, ships_abroad, languages, rating, review_count, claimed, asks from public.vendors`);
    t.eq(rows.length, 1, 'the published listing');
    await t.as(null, `select id, name, price, unit, includes, popular, sort from public.vendor_packages`);
    await t.as(null, `select label, amount, unit, sort from public.vendor_prices`);
    await t.as(null, `select storage_path, sort from public.vendor_photos`);
    await t.as(null, `select date_bs, status from public.vendor_availability`);
    t.eq((await t.as(null, `select id from public.requests`)).length, 0, 'and nobody’s requests');
  }],
  ['the vendor app finds its listing without owner_id', async (t) => {
    const w = await world(t);
    const [r] = await t.as(w.vendorUser, `select public.my_vendor_id() as id`);
    t.eq(r.id, w.vendor, 'the first one made');
    const [none] = await t.as(w.couple, `select public.my_vendor_id() as id`);
    t.eq(none.id, null, 'a couple has none');
  }],
  ['a vendor still edits and makes listings with owner_id hidden', async (t) => {
    const w = await world(t);
    await t.as(w.vendorUser, `update public.vendors set about = 'Still mine' where id = $1`, [w.vendor]);
    t.eq((await t.q(`select about from public.vendors where id = $1`, [w.vendor]))[0].about, 'Still mine', 'edit');
    await t.q(`update public.launch set vendors_open = current_date`);   // Magh 1 has come
    const [v] = await t.as(w.vendorUser, `insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'second', 'Second', 'photo', 'Pokhara') returning id`, [w.vendorUser]);
    t.eq(Boolean(v.id), true, 'insert returning id');
  }],
  ['requests, messages and the vendor inbox work with owner_id hidden', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'Namaste')`, [r.id, w.vendorUser]);
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'replied', 'first reply marks it');
    t.eq((await t.as(w.vendorUser, `select id from public.my_requests()`)).length, 1, 'inbox');
    t.eq((await t.as(w.couple, `select id from public.requests`)).length, 1, 'couple');
  }],

  // ---------- D8: invites ----------
  ['an added listing is up from the start, unowned, and comes with a readable code', async (t) => {
    // A listing we scouted is visible straight away — a family finding them is what gets the
    // business to sign up. The card says plainly that they haven't joined, and scouted.test.mjs
    // holds the line that it carries no price, no calendar and no promise of a reply.
    const l = await addListing(t);
    t.eq(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(l.code), true, `code ${l.code}`);
    const [v] = await t.q(`select owner_id, published, currency, slug, listed_by::text from public.vendors where id = $1`, [l.vendor_id]);
    t.eq([v.owner_id, v.published, v.currency, v.listed_by], [null, true, 'NPR', 'scouted'], 'listing');
    t.eq(v.slug.startsWith('lokta-press-'), true, `slug ${v.slug}`);
    const abroad = await addListing(t, 'Dallas Cards', 'us');
    t.eq((await t.q(`select country, currency from public.vendors where id = $1`, [abroad.vendor_id]))[0], { country: 'US', currency: 'USD' }, 'abroad');
  }],
  ['the owner claims it with the code, any case, with or without the dash', async (t) => {
    const w = await world(t);
    const l = await addListing(t);
    const [u] = await t.q(`insert into auth.users (phone, raw_user_meta_data) values ('+9779833333333', '{"role":"vendor"}') returning id`);
    const [r] = await t.as(u.id, `select public.claim_vendor($1) as id`, [l.code.toLowerCase().replace('-', ' ')]);
    t.eq(r.id, l.vendor_id, 'claimed');
    const [mine] = await t.as(u.id, `select public.my_vendor_id() as id`);
    t.eq(mine.id, l.vendor_id, 'now theirs');
    t.eq((await t.q(`select status from public.vendor_verifications where vendor_id = $1`, [l.vendor_id]))[0].status, 'draft', 'ready for review');
    // The listing was already up, and claiming it doesn't take it down — they inherit it as it
    // stands and fill in the rest. The verified badge is still review's to give.
    const [now] = await t.q(`select published, verified_in from public.vendors where id = $1`, [l.vendor_id]);
    t.eq([now.published, now.verified_in], [true, null], 'theirs now, still unverified');
    // Used once.
    const [again] = await t.as(w.stranger, `select public.claim_vendor($1) as id`, [l.code]);
    t.eq(again.id, null, 'a used code does nothing');
  }],
  ['a wrong code returns nothing, and ten an hour is the limit', async (t) => {
    const w = await world(t);
    for (let i = 0; i < 10; i++) {
      const [r] = await t.as(w.stranger, `select public.claim_vendor('AAAA-AAA${i}') as id`);
      t.eq(r.id, null, `wrong ${i}`);
    }
    const l = await addListing(t);
    await t.fails(w.stranger, `select public.claim_vendor($1)`, [l.code], /Slow down/);
  }],
  ['one business per number, and expired codes say so', async (t) => {
    const w = await world(t);
    const l = await addListing(t);
    await t.fails(w.vendorUser, `select public.claim_vendor($1)`, [l.code], /already has a business/);
    await t.q(`update public.vendor_invites set expires_at = now() - interval '1 day' where code = $1`, [l.code]);
    await t.fails(w.stranger, `select public.claim_vendor($1)`, [l.code], /expired/);
  }],
  ['a new code replaces the old one; owned listings get none', async (t) => {
    const w = await world(t);
    const l = await addListing(t);
    const [n] = await t.as(w.admin, `select public.admin_invite($1, 'resent') as code`, [l.vendor_id]);
    t.eq(n.code === l.code, false, 'a different code');
    t.eq((await t.q(`select count(*)::int as n from public.vendor_invites where vendor_id = $1`, [l.vendor_id]))[0].n, 1, 'one open invite');
    await t.fails(w.admin, `select public.admin_invite($1)`, [w.vendor], /already has an owner/);
  }],
  ['only admins add listings, send codes, or see invites', async (t) => {
    const w = await world(t);
    await t.fails(w.vendorUser, `select * from public.admin_add_listing('Mine', 'photo', 'Kathmandu')`, [], /Admins only/);
    await t.fails(w.couple, `select * from public.open_invites()`, [], /Admins only/);
    await t.fails(w.couple, `select public.add_listing('x', 'photo', 'Kathmandu')`, [], /permission/);
    await t.fails(w.couple, `select public.issue_invite($1)`, [w.draft], /permission/);
    const [made] = await t.as(w.admin, `select * from public.admin_add_listing('Himal Studio', 'photo', 'Pokhara', null, 'NP', 'Sita, phone')`);
    const open = await t.as(w.admin, `select code, vendor_name, note from public.open_invites()`);
    t.eq(open.map((o) => [o.code, o.vendor_name, o.note]), [[made.code, 'Himal Studio', 'Sita, phone']], 'open invites');
    t.eq((await t.as(w.couple, `select code from public.vendor_invites`)).length, 0, 'invites table hidden');
  }],

  ['many listings at once, pasted from a spreadsheet', async (t) => {
    const w = await world(t);
    const rows = [
      'Name\tWhat they do\tCity\tNeighbourhood\tCountry\tNote',
      'Himalayan Lens Studio\tphoto\tPokhara\tLakeside\tNP\tSita, WhatsApp',
      'Lokta Press\tcards\tDallas–Fort Worth\tIrving\tus',
      'Ram Pandit ji, photographer\tphotographer\tKathmandu',
      '\tvenue\tKathmandu',
      'Somewhere\tjuggler\tKathmandu',
      'Garden lawn\tvenue\tLalitpur',
      'Comma Studio,decor,Bhaktapur',
      '',
    ].join('\n');
    const out = await t.q(`select line, name, code, problem from public.import_listings($1)`, [rows]);
    t.eq(out.map((r) => [r.line, r.problem]), [[2, null], [3, null], [4, null], [5, 'No name'], [6, '"juggler" isn\'t a kind of vendor we know'], [7, 'Already on Sayapatri'], [8, null]], 'rows');
    t.eq(out.filter((r) => r.code).length, 4, 'four codes');
    const [us] = await t.q(`select category, country, currency, place, published, owner_id from public.vendors where name = 'Lokta Press'`);
    t.eq(us, { category: 'cards', country: 'US', currency: 'USD', place: 'Irving', published: true, owner_id: null }, 'abroad row');
    t.eq((await t.q(`select category from public.vendors where name = 'Comma Studio'`))[0].category, 'decor', 'comma-separated');
    await t.fails(w.admin, `select * from public.import_listings('x')`, [], /permission/);
  }],

  // ---------- G5: archive, don't delete ----------
  ['a vendor couples have written to cannot be deleted, only archived', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    let refused = false;
    try { await t.q(`savepoint d; delete from public.vendors where id = '${w.vendor}'`); } catch (e) { refused = /Archive it instead/.test(e.message); }
    await t.q(`rollback to savepoint d`);
    t.eq(refused, true, 'delete refused');
    await t.as(w.admin, `select public.archive_vendor($1, 'Closed down')`, [w.vendor]);
    const [v] = await t.q(`select published, archived_at is not null as archived, archived_reason from public.vendors where id = $1`, [w.vendor]);
    t.eq([v.published, v.archived, v.archived_reason], [false, true, 'Closed down'], 'archived');
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'declined', 'the couple is answered');
    t.eq((await t.as(w.couple, `select id from public.requests`)).length, 1, 'and keeps their history');
    t.eq((await t.as(w.couple, `select 1 from public.search_vendors('', 'venue')`)).length, 0, 'gone from search');
  }],
  ['an archived listing cannot be published by approval', async (t) => {
    const w = await world(t);
    await t.as(w.admin, `select public.archive_vendor($1, 'Duplicate')`, [w.draft]);
    await t.q(`insert into public.vendor_verifications (vendor_id, status) values ($1, 'submitted') on conflict (vendor_id) do update set status = 'submitted'`, [w.draft]);
    await t.fails(w.admin, `select public.review_vendor($1, 'approved', null, 'Mangsir 2083')`, [w.draft], /archived/);
    t.eq((await t.as(w.admin, `select vendor_id from public.review_queue()`)).length, 0, 'not in the queue');
  }],
  ['only admins archive', async (t) => {
    const w = await world(t);
    await t.fails(w.vendorUser, `select public.archive_vendor($1, 'nah')`, [w.vendor], /Admins only/);
  }],
  ['a vendor nobody has written to can still be deleted', async (t) => {
    const w = await world(t);
    await t.q(`delete from public.vendors where id = $1`, [w.draft]);
    t.eq((await t.q(`select 1 from public.vendors where id = $1`, [w.draft])).length, 0, 'deleted');
  }],
  ['deleting a vendor account archives the listing and answers its couples', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `select public.delete_my_account()`);
    const [v] = await t.q(`select owner_id, published, archived_at is not null as archived from public.vendors where id = $1`, [w.vendor]);
    t.eq([v.owner_id, v.published, v.archived], [null, false, true], 'listing');
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'declined', 'request answered');
  }],

  // ---------- D5: reviews ----------
  ['the couple reviews a booking once the day has passed', async (t) => {
    const w = await world(t);
    const r = await pastBooking(t, w);
    const [rv] = await t.as(w.couple, `select author_name, wedding_month, rating, body from public.leave_review($1, 5, '  Lovely lawn, on time.  ')`, [r.id]);
    t.eq(rv, { author_name: 'Aasha & Rohan', wedding_month: 'Falgun 2083', rating: 5, body: 'Lovely lawn, on time.' }, 'review');
    const [v] = await t.as(null, `select rating, review_count from public.vendors where id = $1`, [w.vendor]);
    t.eq([Number(v.rating), v.review_count], [5, 1], 'tally');
    const [n] = await t.q(`select kind, title from public.notifications where user_id = $1 and kind = 'review'`, [w.vendorUser]);
    t.eq(n.title, 'Aasha & Rohan left a review: 5 of 5', 'the vendor is told');
    await t.fails(w.couple, `select public.leave_review($1, 4)`, [r.id], /already/);
  }],
  ['not before the day, not without a booking, not by anyone else', async (t) => {
    const w = await world(t);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.fails(w.couple, `select public.leave_review($1, 5)`, [r.id], /booked vendor/);
    await t.as(w.vendorUser, `select public.hold_date($1, 14)`, [r.id]);
    await t.as(w.couple, `select public.confirm_booking($1, 400000)`, [r.id]);
    await t.fails(w.couple, `select public.leave_review($1, 5)`, [r.id], /day after the wedding/);
    await t.q(`update public.lagan_dates set date_ad = current_date - 3 where wedding_id = $1 and date_bs = $2`, [w.w1, F16]);
    await t.fails(w.stranger, `select public.leave_review($1, 1)`, [r.id], /Only the couple/);
    await t.fails(w.vendorUser, `select public.leave_review($1, 5)`, [r.id], /Only the couple/);
    await t.fails(w.couple, `select public.leave_review($1, 6)`, [r.id], /one to five/);
    await t.fails(w.couple, `insert into public.reviews (request_id, vendor_id, author_name, rating) values ($1, $2, 'x', 5)`, [r.id, w.vendor], /permission/);
  }],
  ['the vendor replies once; the couple is told', async (t) => {
    const w = await world(t);
    const r = await pastBooking(t, w);
    const [rv] = await t.as(w.couple, `select id from public.leave_review($1, 4, 'Good food')`, [r.id]);
    await t.fails(w.stranger, `select public.reply_to_review($1, 'hi')`, [rv.id], /Only the vendor/);
    await t.as(w.vendorUser, `select public.reply_to_review($1, ' Thank you both! ')`, [rv.id]);
    t.eq((await t.q(`select reply from public.reviews where id = $1`, [rv.id]))[0].reply, 'Thank you both!', 'reply');
    await t.fails(w.vendorUser, `select public.reply_to_review($1, 'again')`, [rv.id], /already/);
    t.eq((await t.q(`select title from public.notifications where user_id = $1 and kind = 'review_reply'`, [w.couple]))[0].title, 'Garden lawn replied to your review', 'told');
    await t.fails(w.vendorUser, `update public.reviews set rating = 5 where id = $1`, [rv.id], /permission/);
  }],
  ['anyone reads reviews, but not who wrote them; hidden ones drop out of the tally', async (t) => {
    const w = await world(t);
    const r = await pastBooking(t, w);
    const [rv] = await t.as(w.couple, `select id from public.leave_review($1, 2, 'Late')`, [r.id]);
    t.eq((await t.as(null, `select rating, body from public.reviews`)).map((x) => x.body), ['Late'], 'public');
    await t.fails(null, `select author_id from public.reviews`, [], /permission/);
    await t.fails(w.vendorUser, `select public.hide_review($1)`, [rv.id], /Admins only/);
    await t.as(w.admin, `select public.hide_review($1)`, [rv.id]);
    t.eq((await t.as(null, `select id from public.reviews`)).length, 0, 'hidden from the public');
    t.eq((await t.as(w.couple, `select id from public.reviews`)).length, 1, 'not from its author');
    const [v] = await t.q(`select rating, review_count from public.vendors where id = $1`, [w.vendor]);
    t.eq([v.rating, v.review_count], [null, 0], 'tally');
  }],

  ['the morning after, the couple is asked once how it went', async (t) => {
    const w = await world(t);
    const r = await pastBooking(t, w);
    await t.q(`update public.lagan_dates set date_ad = (now() at time zone 'Asia/Kathmandu')::date - 1 where wedding_id = $1 and date_bs = $2`, [w.w1, F16]);
    t.eq((await t.q(`select public.ask_for_reviews() as n`))[0].n, 1, 'asked');
    t.eq((await t.q(`select public.ask_for_reviews() as n`))[0].n, 0, 'only once');
    const [n] = await t.q(`select title, data ->> 'request_id' as rid from public.notifications where user_id = $1 and kind = 'review_ask'`, [w.couple]);
    t.eq([n.title, n.rid], ['How was Garden lawn?', r.id], 'notification');
  }],

  // ---------- H6: rates ----------
  ['rates move a little, not a lot; hand-typed ones may catch up once', async (t) => {
    const out = (await t.q(`select public.apply_fx_rates('{"USD": 150.32, "GBP": 200.9, "JPY": 9.5, "NPR": 3, "XYZ": 2}'::jsonb, 'test') as r`))[0].r;
    t.eq(Object.keys(out.applied).sort(), ['GBP', 'USD'], 'applied');
    t.eq(Object.keys(out.refused), ['JPY'], 'refused');
    t.eq(Number((await t.q(`select npr from public.fx_rates where currency = 'NPR'`))[0].npr), 1, 'rupees stay 1');
    // Now that USD has a source, a 20% jump is refused.
    const next = (await t.q(`select public.apply_fx_rates('{"USD": 182}'::jsonb, 'test') as r`))[0].r;
    t.eq(Object.keys(next.refused), ['USD'], 'second jump refused');
    t.eq((await t.q(`select count(*)::int as n from public.audit_log where action = 'rates refused'`))[0].n, 2, 'logged');
  }],
  ['nobody but the job can set rates through it', async (t) => {
    const w = await world(t);
    await t.fails(w.admin, `select public.apply_fx_rates('{"USD": 151}'::jsonb, 'me')`, [], /permission/);
  }],

  // ---------- D9: events ----------
  ['the apps log events; nobody but admins reads them', async (t) => {
    const w = await world(t);
    await t.as(null, `insert into public.events (device, app, name) values ('dev-aaaaaaaa', 'couple', 'app_open')`);
    await t.as(w.couple, `insert into public.events (device, app, name, props) values ('dev-aaaaaaaa', 'couple', 'request_sent', '{"category":"venue"}')`);
    t.eq((await t.q(`select user_id from public.events order by id`)).map((e) => e.user_id), [null, w.couple], 'user from the session');
    await t.fails(w.couple, `insert into public.events (device, app, name, user_id) values ('dev-aaaaaaaa', 'couple', 'x_y', $1)`, [w.couple2], /permission/);
    await t.fails(null, `insert into public.events (device, app, name) values ('bad', 'couple', 'app_open')`, [], /check/);
    await t.fails(null, `insert into public.events (device, app, name) values ('dev-aaaaaaaa', 'couple', 'DROP TABLE')`, [], /check/);
    t.eq((await t.as(w.couple, `select id from public.events`)).length, 0, 'not readable');
    t.eq((await t.as(w.admin, `select id from public.events`)).length, 2, 'admins read');
  }],
  ['the funnel counts devices that reached each step in order', async (t) => {
    const w = await world(t);
    const log = (device, name) => t.q(`insert into public.events (device, app, name) values ($1, 'couple', $2)`, [device, name]);
    for (const d of ['dev-11111111', 'dev-22222222', 'dev-33333333', 'dev-44444444']) await log(d, 'app_open');
    for (const d of ['dev-11111111', 'dev-22222222', 'dev-33333333']) await log(d, 'onboarding_done');
    for (const d of ['dev-11111111', 'dev-22222222']) await log(d, 'vendor_viewed');
    await log('dev-11111111', 'shortlisted');
    await log('dev-99999999', 'request_sent');   // never opened the app in the window: not counted
    const rows = await t.as(w.admin, `select name, devices::int, of_first::float from public.funnel('couple')`);
    t.eq(rows.map((r) => [r.name, r.devices]), [['app_open', 4], ['onboarding_done', 3], ['vendor_viewed', 2], ['shortlisted', 1], ['request_sent', 0], ['booked', 0]], 'funnel');
    t.eq(rows[1].of_first, 75, 'percent of the first step');
    await t.fails(w.couple, `select * from public.funnel()`, [], /Admins only/);
  }],

  // ---------- Help reaches a person ----------
  ['a note or a call-back request lands with the team, and only the team', async (t) => {
    const w = await world(t);
    await t.q(`update public.profiles set phone = '+9779800000001' where id = $1`, [w.couple]);
    await t.q(`update public.weddings set bride_name = 'Aasha', groom_name = 'Rohan' where id = $1`, [w.w1]);
    await t.as(w.couple, `insert into public.feedback (app, kind, body) values ('couple', 'call', 'About our venue')`);
    await t.fails(null, `insert into public.feedback (app, kind, body) values ('couple', 'note', 'hi')`, [], /permission/);
    await t.fails(w.couple, `insert into public.feedback (app, kind, user_id) values ('couple', 'note', $1)`, [w.couple2], /permission/);
    t.eq((await t.as(w.couple, `select id from public.feedback`)).length, 0, 'not readable by its sender');
    await t.fails(w.couple, `select * from public.feedback_inbox()`, [], /Admins only/);
    const [f] = await t.as(w.admin, `select id, kind, body, name, phone from public.feedback_inbox()`);
    t.eq([f.kind, f.body, f.name, f.phone], ['call', 'About our venue', 'Aasha & Rohan', '+9779800000001'], 'inbox');
    await t.as(w.admin, `select public.feedback_done($1)`, [f.id]);
    t.eq((await t.as(w.admin, `select id from public.feedback_inbox()`)).length, 0, 'done');
  }],
  ['five messages an hour, then a polite no', async (t) => {
    const w = await world(t);
    for (let i = 0; i < 5; i++) await t.as(w.couple, `insert into public.feedback (app, kind, body) values ('couple', 'note', 'n${i}')`);
    await t.fails(w.couple, `insert into public.feedback (app, kind, body) values ('couple', 'note', 'again')`, [], /Slow down/);
  }],
];
