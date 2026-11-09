// Everything else the integrity migration promises.
import { world } from './fixtures.mjs';

export default [
  ['saait is public, and 2083 has all 41 days', async (t) => {
    const rows = await t.as(null, `select count(*)::int as n from public.saait where date_bs like '2083-%'`);
    t.eq(rows[0].n, 41, 'saait days');
    const [f16] = await t.as(null, `select date_ad::text, lagan from public.saait where date_bs = '2083-11-16'`);
    t.eq([f16.date_ad, f16.lagan], ['2027-02-28', 'day'], 'Falgun 16');
  }],
  ['nobody but Sayapatri edits the saait', async (t) => {
    const w = await world(t);
    await t.fails(w.admin, `insert into public.saait (date_bs, date_ad, lagan) values ('2083-12-01', '2027-03-15', 'day')`);
  }],
  ['updated_at moves when a row changes', async (t) => {
    const w = await world(t);
    await t.q(`update public.weddings set updated_at = now() - interval '1 day' where id = $1`, [w.w1]);
    await t.as(w.couple, `update public.weddings set guests = 250 where id = $1`, [w.w1]);
    const [r] = await t.q(`select updated_at > now() - interval '1 minute' as fresh from public.weddings where id = $1`, [w.w1]);
    t.eq(r.fresh, true, 'fresh');
  }],
  ['approving a verification publishes the vendor and is logged', async (t) => {
    const w = await world(t);
    await t.q(`insert into public.vendor_verifications (vendor_id, status) values ($1, 'submitted')`, [w.draft]);
    await t.as(w.admin, `update public.vendor_verifications set status = 'approved', badge_month = 'Mangsir 2083' where vendor_id = $1`, [w.draft]);
    const [v] = await t.q(`select published, verified_in from public.vendors where id = $1`, [w.draft]);
    t.eq([v.published, v.verified_in], [true, 'Mangsir 2083'], 'vendor');
    const [log] = await t.q(`select actor, action from public.audit_log where target_id = $1`, [w.draft]);
    t.eq([log.actor, log.action], [w.admin, 'verification approved'], 'audit');
  }],
  ['a vendor cannot approve themselves', async (t) => {
    const w = await world(t);
    await t.q(`insert into public.vendor_verifications (vendor_id, status) values ($1, 'submitted')`, [w.draft]);
    await t.fails(w.vendorUser, `update public.vendor_verifications set status = 'approved' where vendor_id = $1`, [w.draft]);
    t.eq((await t.q(`select published from public.vendors where id = $1`, [w.draft]))[0].published, false, 'still draft');
  }],
  ['making someone an admin is logged, and only admins can read the log', async (t) => {
    const w = await world(t);   // the fixture promotes w.admin, which is itself a role change
    t.eq((await t.as(w.couple, `select * from public.audit_log`)).length, 0, 'couple sees nothing');
    const rows = await t.as(w.admin, `select action, target_id from public.audit_log`);
    t.eq(rows.map((r) => [r.action, r.target_id]), [['role admin', w.admin]], 'admin sees the promotion');
  }],
  ['admins can review a draft listing', async (t) => {
    const w = await world(t);
    t.eq((await t.as(w.admin, `select id from public.vendors where id = $1`, [w.draft])).length, 1, 'admin sees the draft');
    t.eq((await t.as(w.stranger, `select id from public.vendors where id = $1`, [w.draft])).length, 0, 'stranger doesn’t');
  }],
  ['a vendor can offer at most four packages', async (t) => {
    const w = await world(t);
    for (const n of ['B', 'C', 'D']) await t.as(w.vendorUser, `insert into public.vendor_packages (vendor_id, name, price) values ($1, $2, 1000)`, [w.vendor, n]);
    await t.fails(w.vendorUser, `insert into public.vendor_packages (vendor_id, name, price) values ($1, 'E', 1000)`, [w.vendor], /at most 4/);
  }],
  ['a photo upload outside your own folder is refused, not an error', async (t) => {
    const w = await world(t);
    await t.fails(w.vendorUser, `insert into storage.objects (bucket_id, name) values ('vendor-photos', 'not-a-uuid/x.jpg')`, [], /row-level security/);
    await t.as(w.vendorUser, `insert into storage.objects (bucket_id, name) values ('vendor-photos', $1)`, [`${w.vendor}/cover.jpg`]);
  }],
  ['photo uploads are images, ten megabytes at most', async (t) => {
    const [b] = await t.q(`select file_size_limit::int, allowed_mime_types from storage.buckets where id = 'vendor-photos'`);
    t.eq([b.file_size_limit, b.allowed_mime_types.includes('image/jpeg'), b.allowed_mime_types.includes('video/mp4')], [10485760, true, false], 'bucket');
  }],
];
