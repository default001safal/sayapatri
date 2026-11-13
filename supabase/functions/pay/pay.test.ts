// The wallet logic that doesn't need the network. From the repo root:  npx -y tsx supabase/functions/pay/pay.test.ts
import { createHmac } from 'node:crypto';

import { ESEWA_TEST_SECRET, donePage, esewaForm, esewaMessage, esewaReturn, esewaSign, esewaStatus, khaltiCheck, khaltiStart, khaltiStatus, payConfig, providers } from './wallets.ts';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

const env = (vars: Record<string, string>) => (name: string) => vars[name];
const off = payConfig(env({}), 'https://x.supabase.co/functions/v1/pay');
const test = payConfig(env({ PAYMENTS_MODE: 'test', KHALTI_SECRET_KEY: 'k' }), 'https://x.supabase.co/functions/v1/pay');
const live = payConfig(env({ PAYMENTS_MODE: 'live' }), 'https://x.supabase.co/functions/v1/pay');

ok('off by default: no wallets', off.mode === 'off' && providers(off).length === 0);
ok('test mode: Khalti sandbox and eSewa\'s test merchant', providers(test).join() === 'khalti,esewa' && test.khalti!.base === 'https://dev.khalti.com/api/v2' && test.esewa!.productCode === 'EPAYTEST');
ok('live never falls back to test keys', providers(live).length === 0, providers(live));

const run = async () => {
  // eSewa signs with HMAC-SHA256, base64: the same as Node's own.
  const msg = 'total_amount=100,transaction_uuid=11-201-13,product_code=EPAYTEST';
  ok('signature matches an independent HMAC', (await esewaSign(ESEWA_TEST_SECRET, msg)) === createHmac('sha256', ESEWA_TEST_SECRET).update(msg).digest('base64'));

  const form = await esewaForm(test.esewa!, { id: '1b9f0f44-7e2c-4a43-9a8f-111111111111', amount: 40000 }, 'https://x/pay/return');
  ok('the form signs total, uuid and product, in that order', form.signed_field_names === 'total_amount,transaction_uuid,product_code' && esewaMessage(form, form.signed_field_names) === 'total_amount=40000,transaction_uuid=1b9f0f44-7e2c-4a43-9a8f-111111111111,product_code=EPAYTEST');
  ok('whole rupees, nothing added', form.amount === '40000' && form.total_amount === '40000' && form.tax_amount === '0');

  const answer = { transaction_code: '000AWEO', status: 'COMPLETE', total_amount: '40,000.0', transaction_uuid: form.transaction_uuid, product_code: 'EPAYTEST', signed_field_names: 'transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names' };
  const signed = { ...answer, signature: await esewaSign(ESEWA_TEST_SECRET, esewaMessage(answer, answer.signed_field_names)) };
  const data = Buffer.from(JSON.stringify(signed)).toString('base64');
  ok('a signed return is believed', (await esewaReturn(test.esewa!, data))?.transaction_uuid === form.transaction_uuid);
  ok('a "+" that arrived as a space still decodes', (await esewaReturn(test.esewa!, data.replace(/\+/g, ' '))) !== undefined);
  const forged = Buffer.from(JSON.stringify({ ...signed, total_amount: '1.0' })).toString('base64');
  ok('a tampered return is not', (await esewaReturn(test.esewa!, forged)) === undefined);

  ok('eSewa COMPLETE for the right amount', esewaStatus({ status: 'COMPLETE', total_amount: '40,000.0' }, 40000) === 'completed');
  ok('eSewa COMPLETE for the wrong amount is a failure', esewaStatus({ status: 'COMPLETE', total_amount: 100 }, 40000) === 'failed');
  ok('eSewa PENDING waits', esewaStatus({ status: 'PENDING' }, 1) === 'pending');

  ok('Khalti counts paisa', khaltiStatus({ status: 'Completed', total_amount: 4000000 }, 40000) === 'completed');
  ok('Khalti, wrong amount', khaltiStatus({ status: 'Completed', total_amount: 1000 }, 40000) === 'failed');
  ok('Khalti, cancelled', khaltiStatus({ status: 'User canceled' }, 40000) === 'failed');

  // Khalti over a pretend network: what we send, and what we make of the answer.
  let sent: { url: string; init: RequestInit } | undefined;
  const fakeFetch = (reply: unknown, status = 200) => (async (url: string, init: RequestInit) => {
    sent = { url, init };
    return new Response(JSON.stringify(reply), { status });
  }) as unknown as typeof fetch;
  const k = await khaltiStart(test, { id: 'pay-1', amount: 40000, vendor_name: 'Garden lawn banquet' }, 'https://x/pay/return', fakeFetch({ pidx: 'abc', payment_url: 'https://test-pay.khalti.com/?pidx=abc' }));
  const req = JSON.parse(String(sent!.init.body));
  ok('Khalti initiate: sandbox URL, Key header, paisa', sent!.url === 'https://dev.khalti.com/api/v2/epayment/initiate/' && (sent!.init.headers as Record<string, string>).authorization === 'Key k' && req.amount === 4000000);
  ok('Khalti initiate: comes back to us with the payment id', req.return_url === 'https://x/pay/return?provider=khalti&payment=pay-1' && req.purchase_order_id === 'pay-1' && k.pidx === 'abc');
  const expired = await khaltiCheck(test, 'abc', 40000, fakeFetch({ status: 'Expired' }, 400));
  ok('Khalti lookup that answers 400 still reads', expired.status === 'failed');

  ok('the page after hands back to the app', donePage(test, 'pay-1', 'completed').includes('sayapatri://paid?status=completed') && donePage(test, 'pay-1', 'completed').includes('payment=pay-1'));

  console.log(failures ? `\n${failures} failing\n` : '\nall passing\n');
  process.exit(failures ? 1 : 0);
};
run();
