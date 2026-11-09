// The call to the language model. Every provider worth using speaks the OpenAI chat-completions
// shape, so the base URL, the model name and even the auth header are configuration, not code:
// changing provider is an env var, not a deploy of new logic.

export type ModelConfig = {
  baseUrl: string;
  apiKey: string;
  /** Some providers issue a pair; left empty for the usual single-token key. */
  keyId?: string;
  /** "Bearer" for most. "Basic" base64-encodes id:secret. Anything else is sent as "<prefix> id:secret". */
  authPrefix: string;
  model: string;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  /** Ask the provider to guarantee JSON. Turn off for providers that reject the field. */
  jsonMode: boolean;
  /**
   * Thinking models spend their output budget on reasoning before they write anything, so a
   * mala can be cut off mid-JSON. Where the provider lets us say (OpenRouter does), 'off' buys
   * back the tokens and the seconds; leave unset for providers that would reject the field.
   */
  reasoning?: 'off' | 'low' | 'medium' | 'high';
};

export type ModelResult = { text: string; promptTokens?: number; completionTokens?: number };

export function authHeader(cfg: ModelConfig): string {
  if (cfg.authPrefix === 'Basic') return `Basic ${btoa(`${cfg.keyId ?? ''}:${cfg.apiKey}`)}`;
  if (cfg.keyId) return `${cfg.authPrefix} ${cfg.keyId}:${cfg.apiKey}`;
  return `${cfg.authPrefix} ${cfg.apiKey}`;
}

/** Models like to wrap JSON in prose or fences. Take the outermost object and parse that. */
export function parseJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('No JSON object in the reply');
  return JSON.parse(body.slice(start, end + 1)) as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function callModel(
  cfg: ModelConfig,
  messages: { role: string; content: string }[],
): Promise<ModelResult> {
  const url = `${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const reasoning = cfg.reasoning === 'off' ? { enabled: false } : cfg.reasoning ? { effort: cfg.reasoning } : undefined;

  let budget = cfg.maxTokens;
  let sendReasoning = Boolean(reasoning);
  let lastError = 'unknown';
  // Three goes at most: a 429 or a 502 on the way to a model is usually over by the next second,
  // and a reply cut off mid-sentence deserves one more with room to finish.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(700);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: authHeader(cfg) },
        body: JSON.stringify({
          model: cfg.model,
          messages,
          temperature: cfg.temperature,
          max_tokens: budget,
          ...(cfg.jsonMode ? { response_format: { type: 'json_object' } } : {}),
          ...(sendReasoning ? { reasoning } : {}),
        }),
        signal: AbortSignal.timeout(cfg.timeoutMs),
      });

      if (!res.ok) {
        lastError = `${res.status} ${(await res.text()).slice(0, 300)}`;
        // Not every provider understands the reasoning switch. If one refuses the request, try
        // again without it before giving up.
        if (res.status === 400 && sendReasoning) {
          sendReasoning = false;
          continue;
        }
        // Our own mistake (a bad key, a model name that doesn't exist): retrying won't fix it.
        if (res.status < 500 && res.status !== 429) break;
        continue;
      }

      const json = await res.json();
      const choice = json?.choices?.[0];
      const text = choice?.message?.content;

      // Out of room: the JSON stops mid-object. Give it twice the budget, once.
      if (choice?.finish_reason === 'length') {
        lastError = `the reply was cut off at ${budget} tokens`;
        budget = Math.min(budget * 2, 8000);
        continue;
      }
      if (typeof text !== 'string' || !text.trim()) {
        lastError = 'the model returned nothing';
        continue;
      }
      return {
        text,
        promptTokens: json?.usage?.prompt_tokens,
        completionTokens: json?.usage?.completion_tokens,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(lastError);
}
