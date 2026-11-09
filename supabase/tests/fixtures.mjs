// A small world for tests: two couples with weddings and lagan dates, a vendor with a published
// listing and a draft one, a stranger and an admin. Built as the database owner, inside the
// test's transaction, so it vanishes when the test ends.

export const F16 = '2083-11-16', F20 = '2083-11-20', F11 = '2083-11-11';

export async function world(t) {
  const user = async (role, phone) =>
    (await t.q(`insert into auth.users (phone, raw_user_meta_data) values ($1, $2) returning id`, [phone, { role }]))[0].id;

  const couple = await user('couple', '+9779800000001');
  const couple2 = await user('couple', '+9779800000002');
  const vendorUser = await user('vendor', '+9779800000003');
  const stranger = await user('couple', '+9779800000004');
  const admin = await user('couple', '+9779800000005');
  await t.q(`update public.profiles set role = 'admin' where id = $1`, [admin]);

  const wedding = async (owner) => (await t.q(
    `insert into public.weddings (owner_id, guests, budget, needs) values ($1, 300, '20-35', '{venue,photo}') returning id`, [owner]))[0].id;
  const w1 = await wedding(couple);
  const w2 = await wedding(couple2);
  for (const w of [w1, w2]) {
    await t.q(`insert into public.lagan_dates (wedding_id, date_bs, date_ad) values
      ($1, '${F11}', '2027-02-23'), ($1, '${F16}', '2027-02-28'), ($1, '${F20}', '2027-03-04')`, [w]);
  }

  const vendor = (await t.q(`insert into public.vendors (owner_id, slug, name, category, area, capacity, published)
    values ($1, 'garden', 'Garden lawn', 'venue', 'Lalitpur', 600, true) returning id`, [vendorUser]))[0].id;
  const draft = (await t.q(`insert into public.vendors (owner_id, slug, name, category, area, published)
    values ($1, 'draft', 'Not live yet', 'photo', 'Kathmandu', false) returning id`, [vendorUser]))[0].id;
  const pkg = (await t.q(`insert into public.vendor_packages (vendor_id, name, price, unit, popular)
    values ($1, 'Classic', 1800, 'plate', true) returning id`, [vendor]))[0].id;
  await t.q(`insert into public.vendor_prices (vendor_id, label, amount, unit) values ($1, 'Secret price', 99000, null)`, [draft]);
  await t.q(`insert into public.vendor_packages (vendor_id, name, price, unit) values ($1, 'Hidden', 50000, 'event')`, [draft]);

  return { couple, couple2, vendorUser, stranger, admin, w1, w2, vendor, draft, pkg };
}

/** A request from a couple's wedding, created the way the app will: as the couple. */
export async function request(t, uid, wedding, vendor, date = F16, extra = {}) {
  const cols = { wedding_id: wedding, vendor_id: vendor, date_bs: date, guests: 300, ...extra };
  const keys = Object.keys(cols);
  const rows = await t.as(uid, `insert into public.requests (${keys.join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) returning *`, Object.values(cols));
  return rows[0];
}
