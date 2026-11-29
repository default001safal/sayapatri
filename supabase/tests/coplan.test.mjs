// Co-plan: invites, joining, what each member can do, the family chat and votes.
import { F16, request, world } from './fixtures.mjs';

const AMA = '+9779841234521';

/** A world with an invite from the couple to Ama, by her number. */
async function invited(t, extra = {}) {
  const w = await world(t);
  const ama = (await t.q(`insert into auth.users (phone, raw_user_meta_data) values ($1, '{"role":"couple"}') returning id`, [AMA]))[0].id;
  const [inv] = await t.as(w.couple, `select * from public.create_invite($1, 'Ama', 'Mother', 'bride', $2, $3, $4)`,
    [w.w1, extra.access ?? 'plan', extra.money ?? false, extra.phone ?? '984 123 4521']);
  return { ...w, ama, inv };
}

/** Ama joins with her own number. */
async function joined(t, extra) {
  const w = await invited(t, extra);
  const [r] = await t.as(w.ama, `select * from public.redeem_invite($1)`, [w.inv.code]);
  t.eq(r.result, 'joined', 'joined');
  return w;
}

export default [
  ['the couple is on their own member list, as the couple', async (t) => {
    const w = await world(t);
    const rows = await t.as(w.couple, `select access, sees_money from public.wedding_members where wedding_id = $1`, [w.w1]);
    t.eq(rows, [{ access: 'couple', sees_money: true }], 'owner row');
  }],
  ['only the couple can invite', async (t) => {
    const w = await world(t);
    await t.fails(w.stranger, `select public.create_invite($1, 'Ama')`, [w.w1], /Only the couple/);
    await t.fails(w.couple2, `select public.create_invite($1, 'Ama')`, [w.w1], /Only the couple/);
  }],
  ['an invite used with the number it was sent to lets them straight in', async (t) => {
    const w = await joined(t);
    const [m] = await t.q(`select name, side, access, sees_money from public.wedding_members where wedding_id = $1 and user_id = $2`, [w.w1, w.ama]);
    t.eq(m, { name: 'Ama', side: 'bride', access: 'plan', sees_money: false }, 'member');
    const [line] = await t.q(`select body from public.family_messages where wedding_id = $1 and kind = 'activity'`, [w.w1]);
    t.eq(line.body, 'Ama joined', 'activity line');
    const told = await t.q(`select kind from public.notifications where user_id = $1`, [w.couple]);
    t.eq(told.map((n) => n.kind), ['joined'], 'couple told');
  }],
  ['an invite used from another number only asks; the couple decides', async (t) => {
    const w = await invited(t);
    const [r] = await t.as(w.stranger, `select * from public.redeem_invite($1)`, [w.inv.code]);
    t.eq(r.result, 'asked', 'asked');
    t.eq((await t.as(w.stranger, `select id from public.weddings where id = $1`, [w.w1])).length, 0, 'sees nothing yet');
    const [jr] = await t.as(w.couple, `select id, name from public.join_requests where wedding_id = $1`, [w.w1]);
    t.eq(jr.name, 'Ama', 'request shows who the invite was for');
    await t.fails(w.stranger, `select public.decide_join($1, true)`, [jr.id], /Not yours/);
    await t.as(w.couple, `select public.decide_join($1, true)`, [jr.id]);
    t.eq((await t.as(w.stranger, `select id from public.weddings where id = $1`, [w.w1])).length, 1, 'in after approval');
  }],
  ['a declined request stays out', async (t) => {
    const w = await invited(t);
    await t.as(w.stranger, `select * from public.redeem_invite($1)`, [w.inv.code]);
    const [jr] = await t.q(`select id from public.join_requests where wedding_id = $1`, [w.w1]);
    await t.as(w.couple, `select public.decide_join($1, false)`, [jr.id]);
    t.eq((await t.as(w.stranger, `select id from public.weddings where id = $1`, [w.w1])).length, 0, 'still out');
  }],
  ['invites end after seven days, and can be resent or cancelled', async (t) => {
    const w = await invited(t);
    await t.q(`update public.wedding_invites set expires_at = now() - interval '1 minute' where id = $1`, [w.inv.id]);
    await t.fails(w.ama, `select * from public.redeem_invite($1)`, [w.inv.code], /run out/);
    await t.as(w.couple, `select public.resend_invite($1)`, [w.inv.id]);
    await t.as(w.couple, `select public.cancel_invite($1)`, [w.inv.id]);
    t.eq((await t.as(w.ama, `select * from public.redeem_invite($1)`, [w.inv.code]))[0].result, 'wrong', 'cancelled code no longer works');
  }],
  ['a used invite can’t be used again, and wrong codes are limited', async (t) => {
    const w = await joined(t);
    await t.fails(w.stranger, `select * from public.redeem_invite($1)`, [w.inv.code], /already used/);
    for (let i = 0; i < 10; i++) t.eq((await t.as(w.stranger, `select * from public.redeem_invite('WRONG' || $1)`, [String(i)]))[0].result, 'wrong', 'wrong code');
    await t.fails(w.stranger, `select * from public.redeem_invite($1)`, [w.inv.code], /Slow down/);
  }],
  ['a code can be looked at before it’s used, and looking changes nothing', async (t) => {
    const w = await invited(t);
    await t.q(`insert into public.lagan_dates (wedding_id, date_bs, date_ad) values ($1, $2, '2027-02-28') on conflict do nothing`, [w.w1, F16]);
    const [p] = await t.as(w.ama, `select * from public.preview_invite($1)`, [w.inv.code.toLowerCase()]);
    t.eq([p.result, p.invite_name, p.relation, p.side, p.access, p.sees_money, p.for_me], ['ok', 'Ama', 'Mother', 'bride', 'plan', false, true], 'what it opens');
    t.eq(p.dates.includes(F16), true, 'the lagan dates come along');
    const [s] = await t.as(w.stranger, `select * from public.preview_invite($1)`, [w.inv.code]);
    t.eq(s.for_me, false, 'another number would have to ask');
    t.eq((await t.q(`select count(*)::int n from public.wedding_members where wedding_id = $1 and user_id = $2`, [w.w1, w.ama]))[0].n, 0, 'not joined by looking');
    t.eq((await t.as(w.ama, `select * from public.preview_invite('NOPE2345')`))[0].result, 'wrong', 'a wrong code');
    await t.fails(null, `select * from public.preview_invite($1)`, [w.inv.code], /permission denied|Sign in/);
  }],
  ['nobody sees another wedding’s invites', async (t) => {
    const w = await invited(t);
    t.eq((await t.as(w.couple2, `select id from public.wedding_invites`)).length, 0, 'other couple');
    t.eq((await t.as(w.ama, `select id from public.wedding_invites`)).length, 0, 'the invitee');
  }],
  ['“Just look” can’t save, ask or book', async (t) => {
    const w = await joined(t, { access: 'look' });
    await t.fails(w.ama, `insert into public.shortlist (wedding_id, vendor_id) values ($1, $2)`, [w.w1, w.vendor]);
    await t.fails(w.ama, `insert into public.requests (wedding_id, vendor_id, date_bs, guests) values ($1, $2, $3, 300)`, [w.w1, w.vendor, F16]);
    t.eq((await t.as(w.ama, `select id from public.weddings where id = $1`, [w.w1])).length, 1, 'but sees the plan');
    const [v] = await t.as(w.couple, `select * from public.start_vote($1, 'Book them?', null, 24)`, [w.w1]);
    await t.fails(w.ama, `select public.cast_vote($1, 'yes')`, [v.id], /here to look/);
  }],
  ['“Plan with you” saves and asks, but can’t book, cancel or change the dates', async (t) => {
    const w = await joined(t, { access: 'plan' });
    await t.as(w.ama, `insert into public.shortlist (wedding_id, vendor_id) values ($1, $2)`, [w.w1, w.vendor]);
    const [s] = await t.q(`select added_by from public.shortlist where wedding_id = $1`, [w.w1]);
    t.eq(s.added_by, w.ama, 'who saved it');
    const r = await request(t, w.ama, w.w1, w.vendor);
    t.eq(r.asked_by, w.ama, 'who asked');
    await t.as(w.vendorUser, `select public.hold_date($1)`, [r.id]);
    await t.fails(w.ama, `select public.confirm_booking($1)`, [r.id], /Only the couple/);
    await t.fails(w.ama, `select public.cancel_request($1)`, [r.id], /Only the couple/);
    await t.fails(w.ama, `delete from public.lagan_dates where wedding_id = $1`, [w.w1]);
    t.eq((await t.q(`select count(*)::int n from public.lagan_dates where wedding_id = $1`, [w.w1]))[0].n, 3, 'dates untouched');
    await t.as(w.couple, `select public.confirm_booking($1)`, [r.id]);
    const [line] = await t.q(`select body from public.family_messages where wedding_id = $1 and body like '%booked%'`, [w.w1]);
    t.eq(line.body.startsWith('Ama booked') || line.body.includes('booked Garden lawn'), true, 'booking line');
  }],
  ['“Book and pay too” can book', async (t) => {
    const w = await joined(t, { access: 'book', money: true });
    const r = await request(t, w.ama, w.w1, w.vendor);
    await t.as(w.vendorUser, `select public.hold_date($1)`, [r.id]);
    await t.as(w.ama, `select public.confirm_booking($1)`, [r.id]);
    t.eq((await t.q(`select status from public.requests where id = $1`, [r.id]))[0].status, 'booked', 'booked');
  }],
  ['the budget and payments stay hidden unless the couple shows them', async (t) => {
    const w = await joined(t, { access: 'plan' });
    t.eq((await t.as(w.ama, `select public.wedding_budget($1) b`, [w.w1]))[0].b, 'unsure', 'hidden');
    t.eq((await t.as(w.couple, `select public.wedding_budget($1) b`, [w.w1]))[0].b, '20-35', 'couple sees it');
    await t.as(w.couple, `select public.update_member($1, $2, null, true)`, [w.w1, w.ama]);
    t.eq((await t.as(w.ama, `select public.wedding_budget($1) b`, [w.w1]))[0].b, '20-35', 'shown now');
  }],
  ['nobody can remove the couple; the couple can remove anyone else', async (t) => {
    const w = await joined(t, { access: 'book' });
    await t.fails(w.ama, `select public.remove_member($1, $2)`, [w.w1, w.couple], /Only the couple/);
    await t.fails(w.couple, `select public.remove_member($1, $2)`, [w.w1, w.couple], /Nobody can remove the couple/);
    await t.as(w.couple, `select public.remove_member($1, $2)`, [w.w1, w.ama]);
    t.eq((await t.as(w.ama, `select id from public.weddings where id = $1`, [w.w1])).length, 0, 'access gone at once');
  }],
  ['a partner invited as the couple can invite and decide too', async (t) => {
    const w = await joined(t, { access: 'couple' });
    const [inv] = await t.as(w.ama, `select * from public.create_invite($1, 'Buwa')`, [w.w1]);
    t.eq(inv.name, 'Buwa', 'partner invites');
    await t.as(w.ama, `update public.weddings set guests = 400 where id = $1`, [w.w1]);
    const [wd] = await t.q(`select guests, owner_id from public.weddings where id = $1`, [w.w1]);
    t.eq([wd.guests, wd.owner_id], [400, w.couple], 'edits, owner unchanged');
  }],
  ['members leave; the one who started the plan can’t', async (t) => {
    const w = await joined(t);
    await t.as(w.ama, `select public.leave_wedding($1)`, [w.w1]);
    t.eq((await t.as(w.ama, `select id from public.weddings where id = $1`, [w.w1])).length, 0, 'left');
    await t.fails(w.couple, `select public.leave_wedding($1)`, [w.w1], /stays yours/);
  }],
  ['the family chat is the family’s, and names come from the member list', async (t) => {
    const w = await joined(t);
    await t.as(w.ama, `insert into public.family_messages (wedding_id, author_id, author_name, body) values ($1, $2, 'The Queen', 'Lovely lawn!')`, [w.w1, w.ama]);
    const [m] = await t.as(w.couple, `select author_name, body from public.family_messages where kind = 'text'`);
    t.eq([m.author_name, m.body], ['Ama', 'Lovely lawn!'], 'stamped name');
    t.eq((await t.as(w.couple2, `select id from public.family_messages`)).length, 0, 'other couple sees nothing');
    await t.fails(w.ama, `insert into public.family_messages (wedding_id, author_id, kind, body) values ($1, $2, 'activity', 'Ama booked everything')`, [w.w1, w.ama]);
    await t.fails(w.stranger, `insert into public.family_messages (wedding_id, author_id, body) values ($1, $2, 'hi')`, [w.w1, w.stranger]);
    const told = await t.q(`select kind, title from public.notifications where user_id = $1 and kind = 'family'`, [w.couple]);
    t.eq(told.map((n) => n.title), ['Ama'], 'couple told');
  }],
  ['votes end at a set time, one ballot each', async (t) => {
    const w = await joined(t);
    const [v] = await t.as(w.ama, `select * from public.start_vote($1, 'Book Garden lawn?', $2, 24)`, [w.w1, w.vendor]);
    await t.as(w.couple, `select public.cast_vote($1, 'yes')`, [v.id]);
    await t.as(w.couple, `select public.cast_vote($1, 'no')`, [v.id]);
    await t.as(w.ama, `select public.cast_vote($1, 'yes')`, [v.id]);
    const ballots = await t.as(w.couple, `select choice from public.family_ballots where vote_id = $1 order by choice`, [v.id]);
    t.eq(ballots.map((b) => b.choice), ['no', 'yes'], 'changed mind, one each');
    await t.q(`update public.family_votes set ends_at = now() - interval '1 minute' where id = $1`, [v.id]);
    await t.fails(w.ama, `select public.cast_vote($1, 'no')`, [v.id], /ended/);
    await t.fails(w.stranger, `select public.cast_vote($1, 'no')`, [v.id], /Not your vote/);
  }],
  ['“My jobs and votes” hears its own kinds; bookings always come through', async (t) => {
    const w = await joined(t);
    await t.as(w.ama, `select public.set_my_notify($1, 'mine')`, [w.w1]);
    const r = await request(t, w.couple, w.w1, w.vendor);
    await t.as(w.vendorUser, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'Namaste!')`, [r.id, w.vendorUser]);
    let [n] = await t.q(`select push from public.notifications where user_id = $1 and kind = 'message'`, [w.ama]);
    t.eq(n.push, false, 'not her job: in the app only');
    await t.as(w.couple, `select public.update_member($1, $2, null, null, null, null, '{venue}')`, [w.w1, w.ama]);
    await t.as(w.vendorUser, `insert into public.messages (request_id, sender_id, body) values ($1, $2, 'Still free')`, [r.id, w.vendorUser]);
    const pushes = await t.q(`select push from public.notifications where user_id = $1 and kind = 'message'`, [w.ama]);
    t.eq(pushes.map((x) => x.push).sort(), [false, true], 'venues are her job now');
    await t.as(w.ama, `select public.set_my_notify($1, 'evening')`, [w.w1]);
    await t.as(w.vendorUser, `select public.hold_date($1)`, [r.id]);
    [n] = await t.q(`select push from public.notifications where user_id = $1 and kind = 'held'`, [w.ama]);
    t.eq(n.push, true, 'holds always');
  }],
  ['one plan per person', async (t) => {
    const w = await joined(t);
    const [inv2] = await t.as(w.couple2, `select * from public.create_invite($1, 'Ama', null, null, 'plan', false, $2)`, [w.w2, AMA]);
    await t.fails(w.ama, `select * from public.redeem_invite($1)`, [inv2.code], /already on a wedding plan/);
  }],
];
