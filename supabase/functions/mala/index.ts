// Mala, the AI planner. The couple sends a sentence; this returns a wedding team that is really
// free on their lagan date, with every rupee worked out here.
//
// The model never touches the database. It is handed a short list of candidates, and everything
// it picks is checked back against that list before a single price is added up. If it is slow,
// over its limit or wrong, the couple still gets a mala from the rules in fallback.ts.
//
//   supabase secrets set MALA_API_KEY=sk-or-v1-… MALA_BASE_URL=https://openrouter.ai/api/v1 \
//     MALA_MODEL=deepseek/deepseek-v4.1-flash-1017
//   supabase functions deploy mala

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

import { cors, json } from '../_shared/cors.ts';
import { findDate, label } from './dates.ts';
import { fallbackReply } from './fallback.ts';
import { callModel, parseJson, type ModelConfig } from './model.ts';
import { priceFor } from './pricing.ts';
import { buildMessages } from './prompt.ts';
import type { Candidate, LaganDate, Mala, ModelReply, Turn, Wedding } from './types.ts';
import { buildMala } from './validate.ts';

const env = (name: string, fallback = '') => Deno.env.get(name) ?? fallback;

const SUPABASE_URL = env('SUPABASE_URL');
const ANON_KEY = env('SUPABASE_ANON_KEY', env('SUPABASE_PUBLISHABLE_KEY'));
const SERVICE_KEY = env('SUPABASE_SERVICE_ROLE_KEY', env('SUPABASE_SECRET_KEY'));

/** How many malas one couple may string a day. Protects the bill more than the database. */
const DAILY_LIMIT = Number(env('MALA_DAILY_LIMIT', '40'));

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

  // Everything the couple can see is read as the couple, so row level security still decides.
  const db = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  // Only the run log is written with the service key; it is never used to read wedding data.
  const admin = SERVICE_KEY ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } }) : null;

  const { data: auth } = await db.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ error: 'Sign in first' }, 401);

  let body: { prompt?: string; wedding_id?: string; date_bs?: string; history?: Turn[]; save?: boolean };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Send JSON' }, 400);
  }
  const prompt = String(body.prompt ?? '').slice(0, 800);
  const started = Date.now();

  // ---------- The wedding, and the dates the pandit gave them ----------
  const weddingQuery = db.from('weddings').select('id, city, guests, budget, needs').limit(1);
  const { data: weddingRow, error: weddingError } = body.wedding_id
    ? await weddingQuery.eq('id', body.wedding_id).maybeSingle()
    : await weddingQuery.eq('owner_id', user.id).maybeSingle();
  if (weddingError) return json({ error: weddingError.message }, 400);
  if (!weddingRow) return json({ error: 'Add your wedding details first' }, 400);

  const { data: laganRows } = await db
    .from('lagan_dates')
    .select('date_bs')
    .eq('wedding_id', weddingRow.id)
    .order('date_bs');
  const lagan: LaganDate[] = (laganRows ?? []).map((d: { date_bs: string }) => ({ date_bs: d.date_bs, label: label(d.date_bs) }));
  if (!lagan.length) return json({ error: 'Add the lagan dates your pandit gave you first' }, 400);

  const wedding: Wedding = {
    id: weddingRow.id,
    city: weddingRow.city,
    guests: weddingRow.guests,
    budget: weddingRow.budget,
    needs: weddingRow.needs ?? [],
    lagan,
  };

  // The date is settled here, not by the model: the candidate list is per date, so the model is
  // only ever shown vendors who are free on the one date it is allowed to use.
  const laganKeys = lagan.map((d) => d.date_bs);
  const dateBs =
    (body.date_bs && laganKeys.includes(body.date_bs) ? body.date_bs : undefined) ??
    findDate(prompt, laganKeys) ??
    laganKeys[0];

  // ---------- Who is actually free that day ----------
  const { data: candidateRows, error: candidateError } = await db.rpc('mala_candidates', {
    p_wedding: wedding.id,
    p_date_bs: dateBs,
    p_per_category: 6,
  });
  if (candidateError) return json({ error: candidateError.message }, 400);
  // The database orders them roughly, to take six per category. What the model is shown as
  // "from Rs …" is the real price for this wedding, worked out by the same code that will
  // charge it — otherwise it would pick an add-on by mistake and call it the cheapest.
  const candidates = ((candidateRows ?? []) as Candidate[])
    .map((v) => ({ ...v, from_amount: priceFor(v, wedding.guests).amount }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.from_amount - b.from_amount);

  // ---------- Ask Mala ----------
  const cfg = modelConfig();
  let reply: ModelReply;
  let source: Mala['source'] = 'model';
  let error: string | null = null;
  let promptTokens: number | undefined;
  let completionTokens: number | undefined;

  const usedToday = admin ? ((await admin.rpc('mala_runs_today', { p_user: user.id })).data as number | null) ?? 0 : 0;
  const overLimit = usedToday >= DAILY_LIMIT;

  if (!candidates.length) {
    // Nobody to choose from: no reason to spend a model call saying so.
    reply = fallbackReply(wedding, candidates, prompt, dateBs);
    source = 'fallback';
  } else if (overLimit || !cfg.apiKey) {
    reply = fallbackReply(wedding, candidates, prompt, dateBs);
    source = 'fallback';
    error = overLimit ? 'daily limit reached' : 'no model key configured';
  } else {
    try {
      const result = await callModel(cfg, buildMessages(wedding, candidates, prompt, body.history ?? [], dateBs));
      reply = parseJson<ModelReply>(result.text);
      promptTokens = result.promptTokens;
      completionTokens = result.completionTokens;
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
      reply = fallbackReply(wedding, candidates, prompt, dateBs);
      source = 'fallback';
    }
  }

  // ---------- Check every pick, then add it up ----------
  let mala = buildMala(reply, candidates, wedding, dateBs, source);
  // A model that picked nothing real is no better than no model at all.
  if (source === 'model' && !mala.items.length && candidates.length) {
    error = error ?? 'the model picked no vendor we offered';
    mala = buildMala(fallbackReply(wedding, candidates, prompt, dateBs), candidates, wedding, dateBs, 'fallback');
  }
  if (overLimit) {
    mala.notes.push('You have strung a lot of malas today. Mala will be back to full strength tomorrow.');
  }

  // ---------- Keep it ----------
  let malaId: string | null = null;
  if (body.save !== false && mala.items.length) {
    const { data: saved } = await db
      .from('malas')
      .insert({
        wedding_id: wedding.id,
        title: mala.title,
        prompt,
        date_bs: mala.date_bs,
        vendor_ids: mala.items.map((i) => i.vendor_id),
        request: { prompt, date_bs: mala.date_bs, categories: mala.items.map((i) => i.category) },
        status: 'draft',
        reply: mala.reply,
        total: mala.total,
        items: mala.items,
      })
      .select('id')
      .maybeSingle();
    malaId = saved?.id ?? null;
  }

  await admin?.from('mala_runs').insert({
    user_id: user.id,
    wedding_id: wedding.id,
    mala_id: malaId,
    prompt,
    model: cfg.model,
    source,
    ok: !error,
    error,
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    latency_ms: Date.now() - started,
  });

  return json({ mala, mala_id: malaId, runs_today: usedToday + 1, daily_limit: DAILY_LIMIT });
});
