// The pre-launch: vendors send a blueprint from the website and hold a founding place; nobody lists
// before Magh 1; the listing starts from the blueprint; the admin sees how it's going.
import { world } from './fixtures.mjs';

const blueprint = (over = {}) => JSON.stringify({
  name: 'Lumbini Lens', person: 'Bikash', phone: '+977 9841-555-123', category: 'photo', more_categories: ['reels', 'nonsense'],
  city: 'Butwal', more_cities: ['Bhairahawa'], ceremonies: ['wedding', 'pasni'], from_price: 45000, price_unit: 'event',
  team_size: '2-5', years: '4-10', work_from: ['instagram', 'word'], instagram: '@lumbinilens', plan_interest: 'pro', source: 'instagram', ...over,
});
const newUser = async (t, phone) => (await t.q(`insert into auth.users (phone, raw_user_meta_data) values ($1, $2) returning id`, [phone, { role: 'vendor' }]))[0].id;

export default [
  ['a vendor pre-enrols with no account and holds the next founding place', async (t) => {
    await world(t);
    const [{ r }] = await t.as(null, `select public.submit_blueprint($1::jsonb) as r`, [blueprint()]);
    t.eq([r.place, r.left, r.new], [3, 997, true], 'two places taken by the fixtures, this is the third');
    const [{ r: again }] = await t.as(null, `select public.submit_blueprint($1::jsonb) as r`, [blueprint({ phone: '9841555123', from_price: 50000 })]);
    t.eq([again.place, again.new], [3, false], 'the same number updates it and keeps its place');
    await t.fails(null, `select * from public.blueprints`, [], /permission/);
  }],
  ['bad blueprints are refused', async (t) => {
    await world(t);
    await t.fails(null, `select public.submit_blueprint($1::jsonb)`, [blueprint({ phone: '123', email: null })], /phone number or an email/);
    await t.fails(null, `select public.submit_blueprint($1::jsonb)`, [blueprint({ name: ' ' })], /business name/);
  }],
  ['nobody lists before Magh 1; then the blueprint becomes the listing and keeps its place', async (t) => {
    await world(t);
    await t.q(`update public.launch set founding_cap = 3`);
    await t.as(null, `select public.submit_blueprint($1::jsonb)`, [blueprint()]);
    t.eq((await t.as(null, `select public.founding_left() as n`))[0].n, 0, 'the held place counts');
    const u = await newUser(t, '+9779841555123');
    await t.fails(u, `insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'lens', 'Lumbini Lens', 'photo', 'Butwal')`, [u], /opens on Magh 1/);
    const [{ b }] = await t.as(u, `select public.my_blueprint() as b`);
    t.eq([b.name, b.city, b.more_categories], ['Lumbini Lens', 'Butwal', ['reels']], 'the app can start from it');
    await t.q(`update public.launch set vendors_open = current_date`);
    const [v] = await t.as(u, `insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'lens', 'Lumbini Lens', 'photo', 'Butwal') returning founding_no, plan`, [u]);
    t.eq([v.founding_no, v.plan], [3, 'premium'], 'held place kept, even with none left');
    const other = await newUser(t, '+9779800000555');
    const [o] = await t.as(other, `insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'late', 'Late', 'decor', 'Butwal') returning founding_no, plan`, [other]);
    t.eq([o.founding_no, o.plan], [null, 'free'], 'no blueprint, no place left: Free');
  }],
  ['held places lapse on Falgun 1', async (t) => {
    await world(t);
    await t.as(null, `select public.submit_blueprint($1::jsonb)`, [blueprint()]);
    const before = (await t.as(null, `select public.founding_left() as n`))[0].n;
    await t.q(`update public.launch set couples_open = current_date`);
    t.eq((await t.as(null, `select public.founding_left() as n`))[0].n, before + 1, 'released');
    await t.fails(null, `select public.submit_blueprint($1::jsonb)`, [blueprint({ phone: '9800000001' })], /closed/);
  }],
  ['the admin sees how the pre-launch is going; nobody else does', async (t) => {
    const w = await world(t);
    await t.as(null, `select public.submit_blueprint($1::jsonb)`, [blueprint()]);
    await t.as(null, `insert into public.launch_list (contact, city, ceremony, month) values ('a@x.com', 'Butwal', 'pasni', '2083-11')`);
    const [{ s }] = await t.as(w.admin, `select public.prelaunch_stats() as s`);
    t.eq([s.vendors, s.families, s.by_trade.photo, s.plan_interest.pro, s.family_ceremony.pasni], [1, 1, 1, 1, 1], 'counts');
    await t.fails(w.vendorUser, `select public.prelaunch_stats()`, [], /Admins only/);
  }],
  ['a preview code lets the team in before launch; a wrong one does nothing', async (t) => {
    await world(t);
    await t.q(`insert into public.preview_codes (code) values ('SAYA-TEAM-1')`);
    t.eq((await t.as(null, `select public.unlock_preview('nope-nope') as ok`))[0].ok, false, 'wrong code');
    const u = await newUser(t, '+9779841000999');
    t.eq((await t.as(u, `select public.unlock_preview(' saya-team-1 ') as ok`))[0].ok, true, 'right code, any case');
    const [v] = await t.as(u, `insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'test-lens', 'Test lens', 'photo', 'Butwal') returning id`, [u]);
    t.eq(Boolean(v.id), true, 'a tester can list before Magh 1');
    await t.fails(null, `select * from public.preview_codes`, [], /permission/);
  }],
];
