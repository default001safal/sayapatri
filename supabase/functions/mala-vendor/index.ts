// Mala for vendors. A signed-in vendor sends a task and what it needs; this returns a draft for
// them to check. Nothing is written to their listing here: the app applies a draft only when the
// vendor taps "Use this".
//
//   setup    free      their page, written from a few lines in their own words
//   reply    Pro       a reply (and the package to quote) for one family's request
//   report   Premium   their last 30 days in plain words, and what to do next
//   caption  Premium   an Instagram caption for their business
//
// It shares Mala's model settings (MALA_API_KEY, MALA_BASE_URL, MALA_MODEL) and run log. Over the
// daily limit, without a key, or when the model's answer fails the checks in tasks.ts, the vendor
// still gets a draft, made by rules from what they gave.
//
//   supabase functions deploy mala-vendor

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

import { cors, json } from '../_shared/cors.ts';
import { callModel, parseJson, type ModelConfig } from '../mala/model.ts';
import { allowed, byRules, check, messagesFor, NEEDS, planNow, type Lang, type Plan, type ReportInput, type Task } from './tasks.ts';

const env = (name: string, fallback = '') => Deno.env.get(name) ?? fallback;
const SUPABASE_URL = env('SUPABASE_URL');
const ANON_KEY = env('SUPABASE_ANON_KEY', env('SUPABASE_PUBLISHABLE_KEY'));
const SERVICE_KEY = env('SUPABASE_SERVICE_ROLE_KEY', env('SUPABASE_SECRET_KEY'));
const DAILY_LIMIT = Number(env('MALA_VENDOR_DAILY_LIMIT', '30'));
const TASKS: Task[] = ['setup', 'reply', 'report', 'caption'];

const modelConfig = (): ModelConfig => ({
  baseUrl: env('MALA_BASE_URL', 'https://openrouter.ai/api/v1'),
  apiKey: env('MALA_API_KEY'),
  keyId: env('MALA_API_KEY_ID') || undefined,
  authPrefix: env('MALA_AUTH_PREFIX', 'Bearer'),
  model: env('MALA_MODEL', 'deepseek/deepseek-v4.1-flash-1017'),
  temperature: Number(env('MALA_TEMPERATURE', '0.4')),
  maxTokens: Number(env('MALA_MAX_TOKENS', '2500')),
  timeoutMs: Number(env('MALA_TIMEOUT_MS', '20000')),
  jsonMode: env('MALA_JSON_MODE', 'true') !== 'false',
  reasoning: (env('MALA_REASONING', 'off') || undefined) as ModelConfig['reasoning'],
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization) return json({ error: 'Sign in first' }, 401);
  // The vendor's own rows are read as the vendor, so row level security still decides.
  const db = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  // Only the run log is written with the service key.
  const admin = SERVICE_KEY ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } }) : null;
  const { data: auth } = await db.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ error: 'Sign in first' }, 401);

  let body: { task?: string; lang?: string; input?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Send JSON' }, 400);
  }
  const task = body.task as Task;
  if (!TASKS.includes(task)) return json({ error: 'Unknown task' }, 400);
  const lang: Lang = body.lang === 'ne' ? 'ne' : 'en';
  const input = { ...(body.input ?? {}) } as Record<string, unknown>;

  // ---------- Whose business, and on which plan ----------
  // owner_id isn't readable through the API, so ask the database whose business this is: the
  // caller's own, or one they're on the team of.
  const { data: vendorId } = await db.rpc('my_vendor_id' as never);
  let vendor = vendorId
    ? ((await db.from('vendors').select('id, name, category, area, plan, plan_until').eq('id', vendorId as string).maybeSingle()).data as
        | { id: string; name: string; category: string; area: string; plan?: Plan; plan_until?: string | null }
        | null)
    : null;
  if (vendorId && !vendor) {
    // Before the launch-plan columns exist, read the business without them: everyone is on Free.
    vendor = (await db.from('vendors').select('id, name, category, area').eq('id', vendorId as string).maybeSingle()).data;
  }
  if (!vendor && task !== 'setup') return json({ error: 'List your business first' }, 403);
  const plan = planNow(vendor?.plan ?? 'free', vendor?.plan_until ?? null);
  if (!allowed(task, plan)) return json({ locked: NEEDS[task], plan });

  if (task === 'setup') {
    input.text = String(input.text ?? '').slice(0, 1500);
    input.name ??= vendor?.name;
    input.category ??= vendor?.category;
    input.area ??= vendor?.area;
    if (!String(input.text).trim()) return json({ error: 'Tell Mala about your business first' }, 400);
  }
  if (task === 'report') {
    // The numbers come from the database, not the device.
    const { data: rows } = await db.rpc('my_vendor_stats' as never, { p_days: 30 } as never);
    const row = (Array.isArray(rows) ? rows[0] : rows) as Record<string, number> | null;
    if (row) input.stats = { views: +row.views, saves: +row.saves, requests: +row.requests, replied: +row.replied, booked: +row.booked };
    input.days = 30;
    if (!input.stats) return json({ error: 'Your numbers aren’t ready yet' }, 409);
  }

  // ---------- Ask Mala, then check what she wrote ----------
  const started = Date.now();
  const cfg = modelConfig();
  const usedToday = admin ? ((await admin.rpc('mala_runs_today', { p_user: user.id })).data as number | null) ?? 0 : 0;
  let draft: unknown = null;
  let source: 'model' | 'fallback' = 'model';
  let error: string | null = null;
  let promptTokens: number | undefined;
  let completionTokens: number | undefined;

  if (usedToday >= DAILY_LIMIT || !cfg.apiKey) {
    error = usedToday >= DAILY_LIMIT ? 'daily limit reached' : 'no model key configured';
  } else {
    try {
      const result = await callModel(cfg, messagesFor(task, lang, input));
      promptTokens = result.promptTokens;
      completionTokens = result.completionTokens;
      draft = check(task, parseJson<unknown>(result.text), input);
      if (!draft) error = 'the draft failed the checks';
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  }
  if (!draft) {
    draft = byRules(task, lang, task === 'report' ? (input as unknown as ReportInput) : input);
    source = 'fallback';
  }

  await admin?.from('mala_runs').insert({
    user_id: user.id,
    prompt: `vendor ${task}: ${String(input.text ?? '').slice(0, 300)}`,
    model: cfg.model,
    source,
    ok: !error,
    error,
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    latency_ms: Date.now() - started,
  });

  return json({ draft, source, runs_today: usedToday + 1, daily_limit: DAILY_LIMIT });
});
