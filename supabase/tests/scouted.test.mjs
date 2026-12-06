// Listings Sayapatri scouted: visible, plainly not signed up, and safe for everyone involved.
// From supabase/tests:  npm test
import { world, request } from './fixtures.mjs';

/** A scouted listing, the way add_listing makes one. Returns its id and the code we'd send. */
async function scouted(t, name = 'Ason phool pasal', category = 'flowers', contact = '+977 9801111222') {
  const [row] = await t.q(
    `select * from public.add_listing($1, $2::public.category, 'Kathmandu', null, 'NP', null, 'scouted from Instagram', null, $3)`,
    [name, category, contact],
  );
  return row;
}

export default [
  ['a scouted listing is visible, and says nothing the business didn’t agree to', async (t) => {
    const w = await world(t);
    const { vendor_id } = await scouted(t);
    const [v] = await t.q(`select published, claimed, listed_by::text, verified_in, reply_minutes from public.vendors where id = $1`, [vendor_id]);
    t.eq(v.published, true, 'published, so a family can find them');
    t.eq(v.claimed, false, 'and plainly unclaimed');
    t.eq(v.listed_by, 'scouted', 'marked as ours');
    t.eq([v.verified_in, v.reply_minutes], [null, null], 'no verification and no promise of a reply');
    const prices = await t.q(`select count(*)::int n from public.vendor_prices where vendor_id = $1`, [vendor_id]);
    const days = await t.q(`select count(*)::int n from public.vendor_availability where vendor_id = $1`, [vendor_id]);
    t.eq([prices[0].n, days[0].n], [0, 0], 'no prices and no calendar');
    void w;
  }],

  ['how to reach a scouted business is never readable through the API', async (t) => {
    await world(t);
    const { vendor_id } = await scouted(t);
    for (const role of ['anon', 'authenticated']) {
      for (const col of ['contact_phone', 'contact_handle', 'owner_id']) {
        const [r] = await t.q(`select has_column_privilege($1, 'public.vendors', $2, 'select') ok`, [role, col]);
        t.eq(r.ok, false, `${role} cannot read ${col}`);
      }
    }
    const [v] = await t.q(`select contact_phone from public.vendors where id = $1`, [vendor_id]);
    t.eq(v.contact_phone, '+977 9801111222', 'but we kept it');
  }],

  ['a request can’t be sent to a business that hasn’t joined', async (t) => {
    const w = await world(t);
    const { vendor_id } = await scouted(t);
    await t.fails(
      w.couple,
      `insert into public.requests (wedding_id, vendor_id, date_bs, guests) values ($1, $2, '2083-11-16', 80)`,
      [w.w1, vendor_id],
      /joined Sayapatri yet/i,
    );
  }],

  ['a family asks instead, and the count is what the business hears', async (t) => {
    const w = await world(t);
    const { vendor_id } = await scouted(t);
    const [one] = await t.as(w.couple, `select public.ask_vendor($1, $2, '2083-11-16', 80, 'Aarav’s pasni') n`, [vendor_id, w.w1]);
    t.eq(one.n, 1, 'one family so far');
    // Asking twice is still one ask: interest, not a way to pester somebody.
    await t.as(w.couple, `select public.ask_vendor($1, $2, '2083-11-16', 80, null) n`, [vendor_id, w.w1]);
    const [again] = await t.q(`select count(*)::int n from public.vendor_asks where vendor_id = $1`, [vendor_id]);
    t.eq(again.n, 1, 'and only one row');
    const [two] = await t.as(w.couple2, `select public.ask_vendor($1, $2, null, null, null) n`, [vendor_id, w.w2]);
    t.eq(two.n, 2, 'a second family counts');
    // The same number on the listing itself, so a card can say it without reading the asks.
    const [v] = await t.q(`select asks from public.vendors where id = $1`, [vendor_id]);
    t.eq(v.asks, 2, 'and the listing carries the count');
  }],

  ['nobody can ask on a plan that isn’t theirs, or for a business already here', async (t) => {
    const w = await world(t);
    const { vendor_id } = await scouted(t);
    await t.fails(w.stranger, `select public.ask_vendor($1, $2, null, null, null)`, [vendor_id, w.w1], /Only the family/i);
    await t.fails(w.couple, `select public.ask_vendor($1, $2, null, null, null)`, [w.vendor, w.w1], /already/i);
  }],

  ['Mala never strings in a business that hasn’t joined', async (t) => {
    const w = await world(t);
    const { vendor_id } = await scouted(t, 'Ason venue', 'venue');
    // Give it everything else Mala looks for, so only the missing owner can keep it out.
    await t.q(`update public.vendors set capacity = 900 where id = $1`, [vendor_id]);
    await t.q(`insert into public.vendor_prices (vendor_id, label, amount, unit) values ($1, 'Per plate', 1200, 'plate')`, [vendor_id]);
    await t.q(`insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, '2083-11-16', '2027-02-28', 'free')`, [vendor_id]);
    const [m] = await t.as(w.couple, `select public.mala_candidates($1, '2083-11-16', 6, null) j`, [w.w1]);
    const names = JSON.parse(JSON.stringify(m.j)).map((c) => c.name);
    t.eq(names.includes('Ason venue'), false, 'left out of the plan');
    t.eq(names.includes('Garden lawn'), true, 'the claimed one is still there');
  }],

  ['the outreach queue is admins only, and empties as messages go out', async (t) => {
    const w = await world(t);
    const { vendor_id, code } = await scouted(t);
    await t.as(w.couple, `select public.ask_vendor($1, $2, '2083-11-16', 80, null)`, [vendor_id, w.w1]);

    const mine = await t.as(w.couple, `select * from public.open_asks()`);
    t.eq(mine.length, 0, 'a family sees nothing in the queue');

    const queue = await t.as(w.admin, `select * from public.open_asks()`);
    t.eq(queue.length, 1, 'the admin sees the ask');
    t.eq([queue[0].business, queue[0].contact_phone, queue[0].code], ['Ason phool pasal', '+977 9801111222', code], 'with who, how to reach them, and the code');

    await t.as(w.admin, `select public.ask_sent($1)`, [queue[0].ask_id]);
    const after = await t.as(w.admin, `select * from public.open_asks()`);
    t.eq(after.length, 0, 'and it leaves the queue once sent');
  }],

  ['a business that claims its listing finds the asks waiting', async (t) => {
    const w = await world(t);
    const { vendor_id, code } = await scouted(t);
    await t.as(w.couple, `select public.ask_vendor($1, $2, '2083-11-16', 80, 'Aarav’s pasni')`, [vendor_id, w.w1]);
    await t.q(`update public.weddings set kind = 'pasni', city = 'Kathmandu' where id = $1`, [w.w1]);

    const owner = (await t.q(`insert into auth.users (phone, raw_user_meta_data) values ('+9779800000077', '{"role":"vendor"}') returning id`))[0].id;
    const [claimed] = await t.as(owner, `select public.claim_vendor($1) id`, [code]);
    t.eq(claimed.id, vendor_id, 'the listing is theirs');

    const waiting = await t.as(owner, `select * from public.my_asks()`);
    t.eq(waiting.length, 1, 'one family was waiting');
    t.eq([waiting[0].guests, waiting[0].kind, waiting[0].city], [80, 'pasni', 'Kathmandu'], 'with the day they need');

    // And now that somebody is there, a real request goes through.
    const r = await request(t, w.couple, w.w1, vendor_id);
    t.eq(r.status, 'waiting', 'a conversation can start');
  }],

  ['a business can say no with the code alone, and is gone', async (t) => {
    const w = await world(t);
    const { vendor_id, code } = await scouted(t);
    await t.as(w.couple, `select public.ask_vendor($1, $2, null, null, null)`, [vendor_id, w.w1]);

    const [out] = await t.q(`select public.decline_listing($1) ok`, [code]);
    t.eq(out.ok, true, 'one tap, no account');
    const [v] = await t.q(`select published, archived_at is not null gone from public.vendors where id = $1`, [vendor_id]);
    t.eq([v.published, v.gone], [false, true], 'the listing comes down');
    const [a] = await t.q(`select status, (select asks from public.vendors where id = $1) asks from public.vendor_asks where vendor_id = $1`, [vendor_id]);
    t.eq([a.status, a.asks], ['dropped', 0], 'and the asks are dropped');
    const [twice] = await t.q(`select public.decline_listing($1) ok`, [code]);
    t.eq(twice.ok, false, 'the code stops working');
  }],

  ['the ceremony filter reaches the mala the app actually calls', async (t) => {
    // There were two mala_candidates and only the dead one had the filter, so a mandap maker
    // could still turn up at a shraddha. One overload now, and this calls it as the app does.
    const w = await world(t);
    const [n] = await t.q(`select count(*)::int c from pg_proc where proname = 'mala_candidates'`);
    t.eq(n.c, 1, 'only one mala_candidates to keep right');

    await t.q(`update public.weddings set kind = 'rites', needs = '{venue,decor}' where id = $1`, [w.w1]);
    const mandap = (await t.q(`insert into public.vendors (owner_id, slug, name, category, area, published, events)
      values ($1, 'mandap-co', 'Mandap makers', 'decor', 'Lalitpur', true, '{wedding}') returning id`, [w.vendorUser]))[0].id;
    await t.q(`insert into public.vendor_prices (vendor_id, label, amount, unit) values ($1, 'Mandap', 40000, 'event')`, [mandap]);
    await t.q(`insert into public.vendor_availability (vendor_id, date_bs, date_ad, status) values ($1, '2083-11-16', '2027-02-28', 'free')`, [mandap]);

    const [m] = await t.as(w.couple, `select public.mala_candidates($1, '2083-11-16', 6, null) j`, [w.w1]);
    const names = JSON.parse(JSON.stringify(m.j)).map((c) => c.name);
    t.eq(names.includes('Mandap makers'), false, 'no mandap at a shraddha');
  }],

  ['the admin screen adds one with how to reach them, and only an admin can', async (t) => {
    const w = await world(t);
    const [made] = await t.as(w.admin, `select * from public.admin_add_listing('Ason phool pasal', 'flowers', 'Kathmandu', null, 'NP', 'found on Instagram', '+977 9801111222')`);
    const [v] = await t.q(`select published, listed_by::text, contact_phone from public.vendors where id = $1`, [made.vendor_id]);
    t.eq([v.published, v.listed_by, v.contact_phone], [true, 'scouted', '+977 9801111222'], 'up, and ours to reach');
    t.eq(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(made.code), true, `code ${made.code}`);
    await t.fails(w.couple, `select * from public.admin_add_listing('Nope', 'flowers', 'Kathmandu')`, [], /Admins only/);
  }],

  ['the seeded demo listings are marked as ours', async (t) => {
    await world(t);
    const [s] = await t.q(`select listed_by::text from public.vendors where slug = 'garden'`);
    t.eq(s.listed_by, 'self', 'one with an owner stays its own');
    const id = (await t.q(`insert into public.vendors (slug, name, category, area, published) values ('old-sample', 'Old sample', 'decor', 'Kathmandu', true) returning id`))[0].id;
    await t.q(`update public.vendors set listed_by = 'sample' where listed_by = 'self' and owner_id is null`);
    const [v] = await t.q(`select listed_by::text from public.vendors where id = $1`, [id]);
    t.eq(v.listed_by, 'sample', 'an ownerless one from the seed is a sample');
  }],
];
