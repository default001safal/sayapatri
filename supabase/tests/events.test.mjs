// Events: one plan per ceremony, several at a time, and vendors who only work some of them.
// From supabase/tests:  npm test
import { world, request } from './fixtures.mjs';

export default [
  ['a vendor is told which ceremony a request is for', async (t) => {
    const w = await world(t);
    await t.q(`update public.weddings set kind = 'pasni', subject_name = 'Aarav', bride_name = null, groom_name = null where id = $1`, [w.w1]);
    await request(t, w.couple, w.w1, w.vendor);
    const [r] = await t.as(w.vendorUser, `select event_kind, subject_name, event_title from public.my_requests()`);
    t.eq([r.event_kind, r.subject_name, r.event_title], ['pasni', 'Aarav', 'Aarav’s pasni'], 'the ceremony, the name and the title');
    // And still nothing it shouldn't have.
    const [all] = await t.as(w.vendorUser, `select * from public.my_requests()`);
    t.eq(Object.keys(all).some((k) => /phone|email/.test(k)), false, 'no phone or email');
  }],
  ['every column of vendors is readable but the few that are ours alone', async (t) => {
    // vendors has column-level grants: a column added later is invisible until it gets one,
    // and the app quietly falls back instead of erroring. Catch it here instead.
    //
    // Three are private on purpose — who owns a listing, and how we reach a business we
    // scouted. Anything else missing its grant is a mistake, and anything appearing in this
    // list that shouldn't be private is one too, so the list is spelled out rather than skipped.
    const PRIVATE = ['contact_handle', 'contact_phone', 'owner_id'];
    const hidden = await t.q(`
      select a.attname
        from pg_attribute a
       where a.attrelid = 'public.vendors'::regclass and a.attnum > 0 and not a.attisdropped
         and not has_column_privilege('anon', 'public.vendors', a.attname, 'select')
       order by a.attname`);
    t.eq(hidden.map((r) => r.attname), PRIVATE, 'exactly these columns are ours alone');
  }],
  ['a plan knows which ceremony it is, and names itself', async (t) => {
    const [me] = await t.q(`insert into auth.users (id, email) values (gen_random_uuid(), 'ama@test') returning id`);
    await t.q(`insert into public.profiles (id, full_name) values ($1, 'Ama') on conflict do nothing`, [me.id]);
    const [brata] = await t.as(me.id, `insert into public.weddings (owner_id, kind, subject_name, city) values ($1, 'bratabandha', 'Aarav', 'Bhaktapur') returning id`, [me.id]);
    const [wed] = await t.as(me.id, `insert into public.weddings (owner_id, kind, bride_name, groom_name, city) values ($1, 'wedding', 'Aasha', 'Rohan', 'Kathmandu') returning id`, [me.id]);
    t.eq((await t.q(`select count(*)::int n from public.weddings where owner_id = $1`, [me.id]))[0].n, 2, 'two plans at once');
    const titles = await t.q(`select public.event_title(w) title from public.weddings w where owner_id = $1 order by kind::text`, [me.id]);
    t.eq(titles.map((r) => r.title).sort().join(' | '), ['Aarav’s bratabandha', 'Aasha & Rohan’s wedding'].sort().join(' | '), 'each names itself');
    // The owner is a member of each, separately.
    t.eq((await t.q(`select count(*)::int n from public.wedding_members where user_id = $1`, [me.id]))[0].n, 2, 'a member of both');
    return { me: me.id, brata: brata.id, wed: wed.id };
  }],
  ['someone on one ceremony never sees the other', async (t) => {
    const [me] = await t.q(`insert into auth.users (id, email) values (gen_random_uuid(), 'buwa@test') returning id`);
    const [mama] = await t.q(`insert into auth.users (id, email) values (gen_random_uuid(), 'mama@test') returning id`);
    for (const u of [me, mama]) await t.q(`insert into public.profiles (id, full_name) values ($1, 'X') on conflict do nothing`, [u.id]);
    const [brata] = await t.as(me.id, `insert into public.weddings (owner_id, kind, subject_name) values ($1, 'bratabandha', 'Aarav') returning id`, [me.id]);
    const [wed] = await t.as(me.id, `insert into public.weddings (owner_id, kind, bride_name) values ($1, 'wedding', 'Aasha') returning id`, [me.id]);
    // Mama joins the bratabandha only.
    await t.q(`insert into public.wedding_members (wedding_id, user_id, name, access) values ($1, $2, 'Mama', 'plan')`, [brata.id, mama.id]);
    const seen = await t.as(mama.id, `select id from public.weddings order by created_at`);
    t.eq(seen.length, 1, 'one plan visible');
    t.eq(seen[0].id, brata.id, 'and it is the bratabandha');
    await t.fails(mama.id, `insert into public.shortlist (wedding_id, vendor_id) values ($1, (select id from public.vendors limit 1))`, [wed.id]);
  }],
  ['a vendor says which ceremonies it works, and its category answers until it does', async (t) => {
    // node-pg hands back an enum array as the raw "{a,b}" text.
    const kinds = (v) => String(v).replace(/[{}"]/g, '').split(',').filter(Boolean);
    const [owner] = await t.q(`insert into auth.users (id, email) values (gen_random_uuid(), 'v@test') returning id`);
    await t.q(`insert into public.profiles (id, full_name) values ($1, 'V') on conflict do nothing`, [owner.id]);
    const [mandap] = await t.q(`insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'm-test', 'Mandap maker', 'mandap', 'Lalitpur') returning id, events`, [owner.id]);
    t.eq(kinds(mandap.events).join(), 'wedding', 'a mandap maker is weddings alone');
    const [pandit] = await t.q(`insert into public.vendors (owner_id, slug, name, category, area) values ($1, 'p-test', 'Pandit ji', 'pandit', 'Bhaktapur') returning events`, [owner.id]);
    t.eq(kinds(pandit.events).includes('rites') && kinds(pandit.events).includes('pasni'), true, 'a pandit does all of them');
    const [dj] = await t.q(`insert into public.vendors (owner_id, slug, name, category, area, events) values ($1, 'd-test', 'DJ', 'dj', 'Kathmandu', array['birthday']::public.event_kind[]) returning events`, [owner.id]);
    t.eq(kinds(dj.events).join(), 'birthday', 'what the vendor said wins');
    const rows = await t.q(`select name from public.vendors where 'rites' = any (events) and category = 'mandap'`);
    t.eq(rows.length, 0, 'no mandap at a shraddha');
  }],
];
