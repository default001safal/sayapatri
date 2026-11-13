// Khalti and eSewa: building their orders and believing their answers. No database here, so it's
// tested without the network (pay.test.ts). The wallet is always asked directly whether money
// arrived: what comes back through the couple's browser is only ever a hint.
//
// Khalti: https://docs.khalti.com/khalti-epayment/  (sandbox keys from test-admin.khalti.com)
// eSewa:  https://developer.esewa.com.np/pages/Epay-V2  (test merchant EPAYTEST, public test key)

export type PayStatus = 'initiated' | 'pending' | 'completed' | 'failed' | 'refunded';
export type Provider = 'khalti' | 'esewa';

export type PayConfig = {
  /** off: nothing can be paid. test: sandbox wallets, no real money. live: real money. */
  mode: 'off' | 'test' | 'live';
  khalti?: { secret: string; base: string };
  esewa?: { productCode: string; secret: string; formUrl: string; statusUrl: string };
  /** Where the wallets send the couple back to (this function's public URL). */
  publicUrl: string;
  /** The page the wallets show as the merchant's site. */
  websiteUrl: string;
  /** The app's own link, so the browser hands back to the app when it's done. */
  appReturn: string;
};

/** eSewa's published test key for EPAYTEST. Useless for real money. */
export const ESEWA_TEST_SECRET = '8gBm/:&EnhH.1/q';

export function payConfig(env: (name: string) => string | undefined, publicUrl: string): PayConfig {
  const raw = env('PAYMENTS_MODE');
  const mode = raw === 'live' ? 'live' : raw === 'test' ? 'test' : 'off';
  const test = mode !== 'live';
  const khaltiSecret = env('KHALTI_SECRET_KEY');
  const esewaCode = env('ESEWA_PRODUCT_CODE') ?? (test ? 'EPAYTEST' : undefined);
  const esewaSecret = env('ESEWA_SECRET_KEY') ?? (test ? ESEWA_TEST_SECRET : undefined);
  return {
    mode,
    khalti: khaltiSecret
      ? { secret: khaltiSecret, base: (env('KHALTI_BASE_URL') ?? (test ? 'https://dev.khalti.com/api/v2' : 'https://khalti.com/api/v2')).replace(/\/$/, '') }
      : undefined,
    esewa:
      esewaCode && esewaSecret
        ? {
            productCode: esewaCode,
            secret: esewaSecret,
            formUrl: env('ESEWA_FORM_URL') ?? (test ? 'https://rc-epay.esewa.com.np/api/epay/main/v2/form' : 'https://epay.esewa.com.np/api/epay/main/v2/form'),
            statusUrl: env('ESEWA_STATUS_URL') ?? (test ? 'https://rc.esewa.com.np/api/epay/transaction/status/' : 'https://epay.esewa.com.np/api/epay/transaction/status/'),
          }
        : undefined,
    publicUrl: (env('PAY_PUBLIC_URL') ?? publicUrl).replace(/\/$/, ''),
    websiteUrl: env('PAY_WEBSITE_URL') ?? 'https://sayapatri-teal.vercel.app',
    appReturn: env('PAY_APP_RETURN') ?? 'sayapatri://paid',
  };
}

/** The wallets a couple can pick right now. */
export const providers = (cfg: PayConfig): Provider[] =>
  cfg.mode === 'off' ? [] : ([cfg.khalti ? 'khalti' : null, cfg.esewa ? 'esewa' : null].filter(Boolean) as Provider[]);

// ---------- eSewa ----------

/** HMAC-SHA256 of the message with the merchant's key, base64: how eSewa signs both ways. */
export async function esewaSign(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
  let binary = '';
  for (const byte of mac) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** "total_amount=100,transaction_uuid=…,product_code=EPAYTEST": the fields, in the order named. */
export const esewaMessage = (fields: Record<string, string>, names: string) =>
  names.split(',').map((n) => `${n}=${fields[n] ?? ''}`).join(',');

/** The hidden form the couple's browser posts to eSewa. Amounts are whole rupees. */
export async function esewaForm(cfg: NonNullable<PayConfig['esewa']>, payment: { id: string; amount: number }, returnUrl: string) {
  const fields: Record<string, string> = {
    amount: String(payment.amount),
    tax_amount: '0',
    total_amount: String(payment.amount),
    transaction_uuid: payment.id,
    product_code: cfg.productCode,
    product_service_charge: '0',
    product_delivery_charge: '0',
    success_url: `${returnUrl}?provider=esewa`,
    failure_url: `${returnUrl}?provider=esewa&payment=${payment.id}&failed=1`,
    signed_field_names: 'total_amount,transaction_uuid,product_code',
  };
  fields.signature = await esewaSign(cfg.secret, esewaMessage(fields, fields.signed_field_names));
  return fields;
}

/** eSewa's success redirect: base64 JSON, signed. Returns it only when the signature is right. */
export async function esewaReturn(cfg: NonNullable<PayConfig['esewa']>, data: string) {
  let body: Record<string, string>;
  try {
    // A '+' in the query string can arrive as a space; URL-safe base64 uses - and _.
    body = JSON.parse(atob(data.replace(/ /g, '+').replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return undefined;
  }
  if (!body?.signed_field_names || !body.signature) return undefined;
  const expected = await esewaSign(cfg.secret, esewaMessage(body, body.signed_field_names));
  return expected === body.signature ? body : undefined;
}

const rupeesOf = (s: unknown) => Number(String(s ?? '').replace(/,/g, ''));

export function esewaStatus(answer: { status?: string; total_amount?: unknown }, amount: number): PayStatus {
  switch (answer.status) {
    case 'COMPLETE':
      return rupeesOf(answer.total_amount) === amount ? 'completed' : 'failed';
    case 'PENDING':
    case 'AMBIGUOUS':
      return 'pending';
    case 'FULL_REFUND':
    case 'PARTIAL_REFUND':
      return 'refunded';
    default:
      return 'failed';
  }
}

/** Asks eSewa itself what happened to a payment. */
export async function esewaCheck(cfg: NonNullable<PayConfig['esewa']>, payment: { id: string; amount: number }, fetchFn = fetch) {
  const url = `${cfg.statusUrl}?product_code=${encodeURIComponent(cfg.productCode)}&total_amount=${payment.amount}&transaction_uuid=${payment.id}`;
  const res = await fetchFn(url, { signal: AbortSignal.timeout(15000) });
  const answer = (await res.json().catch(() => ({}))) as { status?: string; total_amount?: unknown; ref_id?: string };
  return { status: esewaStatus(answer, payment.amount), txn: answer.ref_id ?? undefined, detail: answer };
}

// ---------- Khalti ----------

const khaltiHeaders = (secret: string) => ({ authorization: `Key ${secret}`, 'content-type': 'application/json' });

/** Starts a Khalti payment. Khalti counts in paisa. */
export async function khaltiStart(
  cfg: PayConfig,
  payment: { id: string; amount: number; vendor_name: string },
  returnUrl: string,
  fetchFn = fetch,
): Promise<{ pidx: string; url: string }> {
  const k = cfg.khalti!;
  const res = await fetchFn(`${k.base}/epayment/initiate/`, {
    method: 'POST',
    headers: khaltiHeaders(k.secret),
    body: JSON.stringify({
      return_url: `${returnUrl}?provider=khalti&payment=${payment.id}`,
      website_url: cfg.websiteUrl,
      amount: payment.amount * 100,
      purchase_order_id: payment.id,
      purchase_order_name: `Advance for ${payment.vendor_name}`.slice(0, 100),
    }),
    signal: AbortSignal.timeout(15000),
  });
  const body = (await res.json().catch(() => ({}))) as { pidx?: string; payment_url?: string; detail?: string };
  if (!res.ok || !body.pidx || !body.payment_url) throw new Error(body.detail ?? `Khalti said ${res.status}`);
  return { pidx: body.pidx, url: body.payment_url };
}

export function khaltiStatus(answer: { status?: string; total_amount?: unknown }, amount: number): PayStatus {
  switch (answer.status) {
    case 'Completed':
      return Number(answer.total_amount) === amount * 100 ? 'completed' : 'failed';
    case 'Pending':
    case 'Initiated':
      return 'pending';
    case 'Refunded':
    case 'Partially Refunded':
      return 'refunded';
    default:
      // Expired, User canceled, Failed, or an answer we don't know.
      return 'failed';
  }
}

/** Asks Khalti itself what happened to a payment (its lookup answers 400 for expired or cancelled). */
export async function khaltiCheck(cfg: PayConfig, pidx: string, amount: number, fetchFn = fetch) {
  const k = cfg.khalti!;
  const res = await fetchFn(`${k.base}/epayment/lookup/`, {
    method: 'POST',
    headers: khaltiHeaders(k.secret),
    body: JSON.stringify({ pidx }),
    signal: AbortSignal.timeout(15000),
  });
  const answer = (await res.json().catch(() => ({}))) as { status?: string; total_amount?: unknown; transaction_id?: string };
  return { status: khaltiStatus(answer, amount), txn: answer.transaction_id ?? undefined, detail: answer };
}

// ---------- Pages the couple's browser sees ----------

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const page = (title: string, body: string, head = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title>${head}
<style>body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#FBF7F1;color:#1F1A17;display:grid;place-items:center;min-height:100vh}
main{max-width:340px;padding:24px;text-align:center}h1{font-size:20px;margin:0 0 8px}a{color:#A51C24;font-weight:600}</style>
</head><body><main>${body}</main></body></html>`;

/** Posts the signed form to eSewa as soon as it loads. */
export const esewaPage = (formUrl: string, fields: Record<string, string>) =>
  page(
    'Opening eSewa',
    `<h1>Opening eSewa…</h1><form id="f" method="POST" action="${escape(formUrl)}">${Object.entries(fields)
      .map(([k, v]) => `<input type="hidden" name="${escape(k)}" value="${escape(v)}">`)
      .join('')}<noscript><button>Continue to eSewa</button></noscript></form><script>document.getElementById('f').submit()</script>`,
  );

const SAID: Record<PayStatus, [string, string]> = {
  completed: ['Advance paid', 'Thank you. The vendor can see it’s paid.'],
  pending: ['Still checking', 'The wallet hasn’t confirmed it yet. Sayapatri will keep checking.'],
  initiated: ['Still checking', 'The wallet hasn’t confirmed it yet. Sayapatri will keep checking.'],
  failed: ['Not paid', 'Nothing was taken. You can try again from the chat.'],
  refunded: ['Refunded', 'This payment was refunded.'],
};

/** After the wallet: says what happened, and hands back to the app. */
export function donePage(cfg: PayConfig, paymentId: string | undefined, status: PayStatus) {
  const link = `${cfg.appReturn}?status=${status}${paymentId ? `&payment=${paymentId}` : ''}`;
  const [title, line] = SAID[status];
  return page(title, `<h1>${escape(title)}</h1><p>${escape(line)}</p><p><a href="${escape(link)}">Back to Sayapatri</a></p>`, `<meta http-equiv="refresh" content="0;url=${escape(link)}">`);
}
