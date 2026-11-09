// Nepalis abroad: celebrations in more than one place, vendors abroad, and money in more than
// one currency.
import { world, request, F16 } from './fixtures.mjs';

const D_ENGAGEMENT = '2083-09-25'; // Poush 25, 2083 = Sat 9 Jan 2027

// A Dallas engagement and a Kathmandu wedding on the lagan dates, and vendors in three places.
async function abroad(t) {
  const w = await world(t);
  await t.q(`update public.weddings set plan = 'both', lives_country = 'US', lives_city = 'Dallas–Fort Worth', abroad = true, lives_in = 'United States' where id = $1`, [w.w1]);
  const [eng] = await t.q(`insert into public.celebrations (wedding_id, kind, country, city, date_bs, date_ad, guests, sort)
    values ($1, 'engagement', 'US', 'Dallas–Fort Worth', '${D_ENGAGEMENT}', '2027-01-09', 80, 0) returning id`, [w.w1]);
  const [wed] = await t.q(`insert into public.celebrations (wedding_id, kind, country, city, sort)
    values ($1, 'wedding', 'NP', 'Kathmandu', 1) returning id`, [w.w1]);
  const vendor = async (slug, category, country, area, reach, currency, extra = '') => (await t.q(
    `insert into public.vendors (owner_id, slug, name, category, area, country, reach, currency, published ${extra ? ', ships_abroad' : ''})
     values ($1, $2, $2, $3, $4, $5, $6, $7, true ${extra ? ', true' : ''}) returning id`,
    [w.vendorUser, slug, category, area, country, reach, currency]))[0].id;
  const dallasPhoto = await vendor('himal-lens', 'photo', 'US', 'Dallas–Fort Worth', 'abroad', 'USD');
  const nycMakeup = await vendor('nyc-makeup', 'makeup', 'US', 'New York', 'local', 'USD');
  const usPandit = await vendor('us-pandit', 'pandit', 'US', 'Houston', 'country', 'USD');
  const pokhara = await vendor('pokhara-photo', 'photo', 'NP', 'Pokhara', 'local', 'NPR');
  const cards = await vendor('lokta-press', 'cards', 'NP', 'Kathmandu', 'local', 'NPR', 'ships');
  await t.q(`insert into public.vendor_packages (vendor_id, name, price, unit) values ($1, 'Engagement', 1200, 'event')`, [dallasPhoto]);
  await t.q(`insert into public.vendor_packages (vendor_id, name, price, unit) values ($1, 'Day', 300000, 'event')`, [pokhara]);
  await t.q(`insert into public.vendor_prices (vendor_id, label, amount, unit) values ($1, 'Per card', 180, 'piece')`, [cards]);
  return { ...w, eng: eng.id, wed: wed.id, dallasPhoto, nycMakeup, usPandit, pokhara, cards };
}

const names = (rows) => rows.map((r) => r.slug).sort();

export default [
  ['a couple keeps their celebrations; nobody else can see them', async (t) => {
    const w = await abroad(t);
    t.eq((await t.as(w.couple, `select kind from public.celebrations order by sort`)).map((r) => r.kind), ['engagement', 'wedding'], 'the couple');
    t.eq((await t.as(w.couple2, `select id from public.celebrations`)).length, 0, 'another couple');
    t.eq((await t.as(w.vendorUser, `select id from public.celebrations`)).length, 0, 'a vendor');
    await t.fails(w.couple2, `insert into public.celebrations (wedding_id, city) values ($1, 'Pokhara')`, [w.w1], /row-level security/);
  }],
  ['a request can be about the engagement date abroad, not just a lagan date', async (t) => {
    const w = await abroad(t);
    const r = await request(t, w.couple, w.w1, w.dallasPhoto, D_ENGAGEMENT);
    t.eq(r.celebration_id, w.eng, 'linked to the engagement');
    await t.fails(w.couple, `insert into public.requests (wedding_id, vendor_id, date_bs, guests) values ($1, $2, '2083-09-26', 80)`,
      [w.w1, w.dallasPhoto], /one of your own lagan dates/);
  }],
  ['a lagan date belongs to the wedding at home', async (t) => {
    const w = await abroad(t);
    const r = await request(t, w.couple, w.w1, w.vendor, F16);
    t.eq(r.celebration_id, w.wed, 'linked to the Kathmandu wedding');
  }],
  ['a request names its celebration, and must match its date', async (t) => {
    const w = await abroad(t);
    await t.fails(w.couple, `insert into public.requests (wedding_id, vendor_id, date_bs, guests, celebration_id) values ($1, $2, $3, 80, $4)`,
      [w.w1, w.dallasPhoto, F16, w.eng], /date of that celebration/);
    await t.fails(w.couple2, `insert into public.requests (wedding_id, vendor_id, date_bs, guests, celebration_id) values ($1, $2, $3, 80, $4)`,
      [w.w2, w.dallasPhoto, D_ENGAGEMENT, w.eng], /isn.t part of your wedding/);
  }],
  ['search by place: who serves Dallas', async (t) => {
    const w = await abroad(t);
    const rows = await t.as(null, `select slug from public.search_vendors(p_country => 'US', p_city => 'Dallas–Fort Worth')`);
    // Himal Lens is in Dallas; the Houston pandit goes anywhere in the US; New York makeup stays home.
    t.eq(names(rows), ['himal-lens', 'us-pandit'], 'Dallas');
    const ny = await t.as(null, `select slug from public.search_vendors(p_country => 'US', p_city => 'New York')`);
    // Himal Lens goes abroad, so anywhere in the US too.
    t.eq(names(ny), ['himal-lens', 'nyc-makeup', 'us-pandit'], 'New York');
  }],
  ['a vendor abroad who travels shows up for the wedding at home', async (t) => {
    const w = await abroad(t);
    const rows = await t.as(null, `select slug from public.search_vendors(p_country => 'NP', p_city => 'Kathmandu')`);
    t.eq(names(rows), ['garden', 'himal-lens', 'lokta-press'], 'Kathmandu: the valley, plus Himal Lens who travels');
  }],
  ['cards from Kathmandu ship to Dallas', async (t) => {
    const w = await abroad(t);
    const without = await t.as(null, `select slug from public.search_vendors(p_category => 'cards', p_country => 'US', p_city => 'Dallas–Fort Worth')`);
    t.eq(names(without), [], 'not near Dallas');
    const shipped = await t.as(null, `select slug, currency from public.search_vendors(p_category => 'cards', p_country => 'US', p_city => 'Dallas–Fort Worth', p_ships => true)`);
    t.eq(shipped.map((r) => [r.slug, r.currency]), [['lokta-press', 'NPR']], 'shipped from Nepal');
  }],
  ['cards are priced one per family', async (t) => {
    const w = await abroad(t);
    const [r] = await t.as(null, `select public.vendor_from_amount($1, 300) as amount`, [w.cards]);
    t.eq(r.amount, 18000, '100 families × Rs 180');
  }],
  ['search words find the new categories', async (t) => {
    const w = await abroad(t);
    const rows = await t.as(null, `select slug from public.search_vendors(p_query => 'nimto printing')`);
    t.eq(names(rows), ['lokta-press'], 'nimto');
  }],
  ['Mala plans the engagement from vendors who serve Dallas, in dollars', async (t) => {
    const w = await abroad(t);
    await t.q(`update public.weddings set needs = '{photo,makeup,pandit}' where id = $1`, [w.w1]);
    const [r] = await t.as(w.couple, `select public.mala_candidates($1, $2, 6, $3) as c`, [w.w1, D_ENGAGEMENT, w.eng]);
    t.eq(r.c.map((c) => c.name).sort(), ['himal-lens', 'us-pandit'], 'candidates');
    const lens = r.c.find((c) => c.name === 'himal-lens');
    t.eq([lens.currency, Number(lens.npr_rate), lens.from_amount], ['USD', 150, 1200], 'priced in dollars');
  }],
  ['Mala for the wedding at home skips vendors who can’t come', async (t) => {
    const w = await abroad(t);
    await t.q(`update public.weddings set needs = '{photo}' where id = $1`, [w.w1]);
    const [r] = await t.as(w.couple, `select public.mala_candidates($1, $2, 6, $3) as c`, [w.w1, F16, w.wed]);
    t.eq(r.c.map((c) => c.name).sort(), ['himal-lens'], 'Pokhara stays in Pokhara; Himal Lens travels');
  }],
  ['the vendor sees which celebration a request is for, and where', async (t) => {
    const w = await abroad(t);
    await request(t, w.couple, w.w1, w.dallasPhoto, D_ENGAGEMENT);
    const [r] = await t.as(w.vendorUser, `select plan, lives_city, celebration_kind, celebration_country, celebration_city from public.my_requests()`);
    t.eq([r.plan, r.lives_city, r.celebration_kind, r.celebration_country, r.celebration_city],
      ['both', 'Dallas–Fort Worth', 'engagement', 'US', 'Dallas–Fort Worth'], 'request');
  }],
  ['a vendor sets where they work and what they price in', async (t) => {
    const w = await abroad(t);
    await t.as(w.vendorUser, `update public.vendors set country = 'US', area = 'Dallas–Fort Worth', reach = 'country', currency = 'USD', languages = '{ne,en}' where id = $1`, [w.draft]);
    const [v] = await t.q(`select country, currency, reach from public.vendors where id = $1`, [w.draft]);
    t.eq([v.country, v.currency, v.reach], ['US', 'USD', 'country'], 'saved');
    await t.fails(w.vendorUser, `update public.vendors set currency = 'XYZ' where id = $1`, [w.draft], /foreign key/);
    await t.fails(w.vendorUser, `update public.vendors set reach = 'moon' where id = $1`, [w.draft], /check constraint/);
  }],
  ['anyone can read the rates; only the team can change them', async (t) => {
    const w = await abroad(t);
    const [r] = await t.as(null, `select npr from public.fx_rates where currency = 'USD'`);
    t.eq(Number(r.npr), 150, 'USD');
    await t.as(w.couple, `update public.fx_rates set npr = 1 where currency = 'USD'`);
    const [after] = await t.q(`select npr from public.fx_rates where currency = 'USD'`);
    t.eq(Number(after.npr), 150, 'a couple changed nothing');
    await t.as(w.admin, `update public.fx_rates set npr = 151 where currency = 'USD'`);
    const [admin] = await t.q(`select npr from public.fx_rates where currency = 'USD'`);
    t.eq(Number(admin.npr), 151, 'the team can');
  }],
];
