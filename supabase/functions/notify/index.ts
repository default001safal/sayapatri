// Delivers the notifications outbox as push notifications, through Expo. Run every minute by
// pg_cron (see the README); safe to run twice at once, because each run claims its own batch.
//
//   supabase secrets set NOTIFY_SECRET=<a long random string>
//   supabase functions deploy notify --no-verify-jwt
//
// Every notification also stays in the in-app inbox, push or not.

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

import { chunks, plan, readTickets, type Device, type Outgoing, type Ticket } from './expo.ts';

const env = (k: string, d = '') => Deno.env.get(k) ?? d;
const SECRET = env('NOTIFY_SECRET');
const EXPO_TOKEN = env('EXPO_ACCESS_TOKEN');   // only if "enhanced push security" is on in Expo

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get('x-notify-secret') !== SECRET) return new Response('No', { status: 401 });

  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY', env('SUPABASE_SECRET_KEY')), {
    auth: { persistSession: false },
  });

  const { data: batch, error } = await db.rpc('claim_notifications', { p_limit: 200 });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!batch?.length) return Response.json({ sent: 0 });

  const users = [...new Set((batch as Outgoing[]).map((n) => n.user_id))];
  const { data: devices } = await db.from('devices').select('token, user_id').in('user_id', users);
  const { messages, sentFor, nothingToSend } = plan(batch as Outgoing[], (devices ?? []) as Device[]);

  const now = new Date().toISOString();
  if (nothingToSend.length) await db.from('notifications').update({ sent_at: now, error: null }).in('id', nothingToSend);

  const tickets: Ticket[] = [];
  for (const part of chunks(messages, 100)) {
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', ...(EXPO_TOKEN ? { authorization: `Bearer ${EXPO_TOKEN}` } : {}) },
        body: JSON.stringify(part),
        signal: AbortSignal.timeout(15000),
      });
      const json = await res.json();
      const answered = (json?.data ?? []) as Ticket[];
      // Pad a short answer so every message lines up with a ticket.
      tickets.push(...part.map((_, i) => answered[i] ?? ({ status: 'error', message: `HTTP ${res.status}` } as Ticket)));
    } catch (err) {
      tickets.push(...part.map(() => ({ status: 'error', message: String(err) }) as Ticket));
    }
  }

  const { delivered, failed, deadTokens } = readTickets(messages, sentFor, tickets);
  if (delivered.length) await db.from('notifications').update({ sent_at: now, error: null }).in('id', delivered);
  for (const f of failed) await db.from('notifications').update({ error: f.error }).eq('id', f.id);
  if (deadTokens.length) await db.from('devices').delete().in('token', deadTokens);

  return Response.json({ claimed: batch.length, pushed: delivered.length, in_app_only: nothingToSend.length, failed: failed.length, forgotten_devices: deadTokens.length });
});
