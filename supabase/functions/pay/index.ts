// Paying a booking's advance with Khalti or eSewa.
//
//   GET  /pay/options              which wallets are on, and whether it's test money
//   POST /pay      {request_id, provider}   (signed in) starts a payment, returns the wallet's URL
//   POST /pay/check {payment_id}            (signed in) asks the wallet again, after the browser closes
//   GET  /pay/esewa?payment=…      posts the signed form to eSewa
//   GET  /pay/return?provider=…    where the wallets send the couple back; checks with the wallet,
//                                  records it, and hands back to the app
//
// Off until PAYMENTS_MODE is set:
//   supabase secrets set PAYMENTS_MODE=test KHALTI_SECRET_KEY=<test-admin.khalti.com key>
//   (eSewa's test merchant needs nothing.) For real money: PAYMENTS_MODE=live, the live Khalti key,
//   ESEWA_PRODUCT_CODE and ESEWA_SECRET_KEY from eSewa.
//   supabase functions deploy pay --no-verify-jwt

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

import { cors, json } from '../_shared/cors.ts';
import { donePage, esewaCheck, esewaForm, esewaPage, esewaReturn, khaltiCheck, khaltiStart, payConfig, providers, type PayStatus, type Provider } from './wallets.ts';

const env = (name: string) => Deno.env.get(name) || undefined;
const SUPABASE_URL = env('SUPABASE_URL') ?? '';
const ANON_KEY = env('SUPABASE_ANON_KEY') ?? env('SUPABASE_PUBLISHABLE_KEY') ?? '';
const SERVICE_KEY = env('SUPABASE_SERVICE_ROLE_KEY') ?? env('SUPABASE_SECRET_KEY') ?? '';

const cfg = payConfig(env, `${SUPABASE_URL}/functions/v1/pay`);
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const html = (body: string) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

type Payment = { id: string; amount: number; provider: Provider; status: PayStatus; test: boolean; provider_ref: string | null; request_id: string; vendor_name: string };

async function paymentById(id: string | null): Promise<Payment | undefined> {
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const { data } = await admin.rpc('payment_for_wallet', { p_payment: id });
  return (data as Payment[] | null)?.[0];
}

const settle = (id: string, status: PayStatus, ref?: string, txn?: string, detail?: unknown) =>
  admin.rpc('settle_payment', { p_payment: id, p_status: status, p_ref: ref ?? null, p_txn: txn ?? null, p_detail: (detail ?? null) as never });

/** Asks the wallet what happened, and records it. The wallet's word is the only one that counts. */
async function check(p: Payment): Promise<PayStatus> {
  if (p.status === 'completed' || p.status === 'refunded') return p.status;
  try {
    if (p.provider === 'khalti' && cfg.khalti && p.provider_ref) {
      const r = await khaltiCheck(cfg, p.provider_ref, p.amount);
      await settle(p.id, r.status, undefined, r.txn, r.detail);
      return r.status;
    }
    if (p.provider === 'esewa' && cfg.esewa) {
      const r = await esewaCheck(cfg.esewa, p);
      // eSewa answers NOT_FOUND until the couple has finished; that isn't a failure yet.
      const status = r.status === 'failed' && (r.detail as { status?: string }).status === 'NOT_FOUND' && p.status === 'initiated' ? 'initiated' : r.status;
      if (status !== 'initiated') await settle(p.id, status, undefined, r.txn, r.detail);
      return status;
    }
  } catch (err) {
    console.error('wallet check', p.provider, err);
  }
  return p.status === 'initiated' ? 'pending' : p.status;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = new URL(req.url);
  const route = url.pathname.replace(/\/+$/, '').split('/pay')[1] ?? '';

  // ---------- Pages the couple's browser opens ----------
  if (req.method === 'GET') {
    if (route === '/options') return json({ mode: cfg.mode, providers: providers(cfg) });

    if (route === '/esewa') {
      const p = await paymentById(url.searchParams.get('payment'));
      if (!p || p.provider !== 'esewa' || p.status !== 'initiated' || !cfg.esewa) return html(donePage(cfg, p?.id, p?.status === 'completed' ? 'completed' : 'failed'));
      return html(esewaPage(cfg.esewa.formUrl, await esewaForm(cfg.esewa, p, `${cfg.publicUrl}/return`)));
    }

    if (route === '/return') {
      const provider = url.searchParams.get('provider');
      let id = url.searchParams.get('payment');
      if (provider === 'esewa' && url.searchParams.get('data') && cfg.esewa) {
        // The signed answer names the payment; an unsigned or tampered one is ignored, and the
        // status check below decides either way.
        const answer = await esewaReturn(cfg.esewa, url.searchParams.get('data')!);
        id = answer?.transaction_uuid ?? id;
      }
      const p = await paymentById(id);
      if (!p) return html(donePage(cfg, undefined, 'failed'));
      if (provider === 'khalti' && url.searchParams.get('pidx') !== p.provider_ref) return html(donePage(cfg, p.id, 'failed'));
      const status = await check(p);
      return html(donePage(cfg, p.id, status === 'initiated' ? 'failed' : status));
    }
    return json({ error: 'Not found' }, 404);
  }

  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  // ---------- Signed in: the couple ----------
  const authorization = req.headers.get('Authorization') ?? '';
  const db = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: auth } = await db.auth.getUser();
  if (!auth?.user) return json({ error: 'Sign in first' }, 401);
  const body = (await req.json().catch(() => ({}))) as { request_id?: string; provider?: Provider; payment_id?: string };

  if (route === '/check') {
    // Only someone who can see the payment may ask about it.
    const { data: mine } = await db.from('payments').select('id').eq('id', body.payment_id ?? '').maybeSingle();
    const p = mine ? await paymentById(mine.id) : undefined;
    if (!p) return json({ error: 'No such payment' }, 404);
    return json({ status: await check(p) });
  }

  if (route !== '') return json({ error: 'Not found' }, 404);
  if (!body.provider || !providers(cfg).includes(body.provider)) {
    return json({ error: cfg.mode === 'off' ? 'Paying in the app isn’t switched on yet. Pay the vendor as you agreed.' : 'That wallet isn’t available yet.' }, 400);
  }
  const { data: started, error } = await db.rpc('start_payment', { p_request: body.request_id ?? '', p_provider: body.provider, p_test: cfg.mode === 'test' });
  if (error || !started) return json({ error: error?.message ?? 'Couldn’t start the payment' }, 400);
  const p = await paymentById((started as { id: string }).id);
  if (!p) return json({ error: 'Couldn’t start the payment' }, 500);

  try {
    if (p.provider === 'khalti') {
      const k = await khaltiStart(cfg, p, `${cfg.publicUrl}/return`);
      await settle(p.id, 'initiated', k.pidx);
      return json({ payment_id: p.id, url: k.url, test: p.test });
    }
    return json({ payment_id: p.id, url: `${cfg.publicUrl}/esewa?payment=${p.id}`, test: p.test });
  } catch (err) {
    await settle(p.id, 'failed', undefined, undefined, { error: String(err) });
    return json({ error: `The wallet didn’t answer: ${err instanceof Error ? err.message : err}. Try again in a moment.` }, 502);
  }
});
