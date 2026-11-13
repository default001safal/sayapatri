// Every function the apps can call, by name. A new one has to be added here on purpose, so an
// internal helper can't become public by accident (Postgres lets everyone execute a new function
// unless told otherwise).

const CALLABLE_SIGNED_OUT = [
  'bs_label', 'can_see_request', 'category_from_word', 'is_admin', 'is_vendor_owner', 'is_wedding_member',
  'search_vendors', 'try_uuid', 'vendor_free_on', 'vendor_from_amount', 'vendor_visible', 'word_describes',
];
const CALLABLE_SIGNED_IN = [
  ...CALLABLE_SIGNED_OUT,
  'admin_add_listing', 'admin_invite', 'archive_vendor', 'cancel_request', 'claim_vendor', 'confirm_booking',
  'decline_request', 'delete_my_account', 'ensure_my_profile', 'feedback_done', 'feedback_inbox', 'funnel', 'hide_review', 'hold_date', 'leave_review',
  'mala_candidates', 'my_requests', 'my_vendor_id', 'open_invites', 'reply_to_review', 'review_queue', 'review_vendor',
  'send_quote', 'set_visit', 'booking_payment', 'start_payment', 'mark_advance_paid',
].sort();

const callable = (t, role) => t.q(`
  select distinct p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege($1, p.oid, 'execute')
     and p.prorettype <> 'trigger'::regtype
     and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
   order by 1`, [role]);

export default [
  ['signed out, only these functions can be called', async (t) => {
    t.eq((await callable(t, 'anon')).map((r) => r.name), CALLABLE_SIGNED_OUT, 'anon');
  }],
  ['signed in, only these functions can be called', async (t) => {
    t.eq((await callable(t, 'authenticated')).map((r) => r.name), CALLABLE_SIGNED_IN, 'authenticated');
  }],
  ['every table has row level security on', async (t) => {
    const rows = await t.q(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity order by 1`);
    t.eq(rows.map((r) => r.relname), [], 'tables without RLS');
  }],
];
