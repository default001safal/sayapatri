// Every function the apps can call, by name. A new one has to be added here on purpose, so an
// internal helper can't become public by accident (Postgres lets everyone execute a new function
// unless told otherwise).

const CALLABLE_SIGNED_OUT = [
  'bs_label', 'can_plan', 'can_see_request', 'can_write_request', 'category_from_word', 'decline_listing', 'is_admin', 'is_couple', 'is_vendor_owner',
  'is_wedding_member', 'search_vendors', 'sees_money', 'try_uuid', 'vendor_free_on', 'vendor_from_amount', 'vendor_visible', 'word_describes',
  // The launch plan: how many founding places are left.
  'founding_left',
  // Business: whether a space, branch or trade is within its plan, so families see only those.
  'extra_shown',
  // The gameplan: asking from a vendor's link, invitation pages and RSVPs, reporting a listing, and
  // the plan check on photos and packages that read policies use.
  'ask_from_link', 'invitation', 'rsvp', 'report_vendor', 'under_plan', 'link_days',
  // Pre-launch: a vendor's blueprint from the website, and the team's preview code.
  'submit_blueprint', 'unlock_preview',
].sort();
const CALLABLE_SIGNED_IN = [
  ...CALLABLE_SIGNED_OUT,
  'admin_add_listing', 'admin_invite', 'archive_vendor', 'ask_sent', 'ask_vendor', 'cancel_request', 'claim_vendor', 'confirm_booking',
  'decline_request', 'delete_my_account', 'ensure_my_profile', 'event_title', 'feedback_done', 'feedback_inbox', 'funnel', 'hide_review', 'hold_date', 'leave_review',
  'mala_candidates', 'my_asks', 'my_requests', 'my_vendor_id', 'open_asks', 'open_invites', 'reply_to_review', 'review_queue', 'review_vendor',
  'send_quote', 'set_visit', 'booking_payment', 'start_payment', 'mark_advance_paid',
  // Co-plan
  'cancel_invite', 'cast_vote', 'create_invite', 'decide_join', 'leave_wedding', 'preview_invite', 'redeem_invite', 'remove_member',
  'resend_invite', 'set_my_notify', 'start_vote', 'update_member', 'wedding_budget',
  // The launch plan: a vendor's own numbers; the founding place (only ever a number back, and the
  // trigger that gives it out runs as the caller).
  'my_vendor_stats',
  // Business and teams: what a business may have, who owns it, and the team.
  'vendor_allowance', 'owns_vendor', 'invite_teammate', 'join_team', 'my_team', 'remove_teammate',
  // The gameplan: demand, calendars, the admin board, replacements.
  'demand_near_me', 'confirm_calendar', 'my_day_notes', 'category_health', 'replacements', 'vendor_dropped_out',
  'my_blueprint', 'prelaunch_stats', 'is_tester',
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
