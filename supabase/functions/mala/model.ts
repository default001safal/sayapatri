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

/**
 * Mala's reply so far, out of half-written JSON: `{"title": "Garden mala", "reply": "Here's a te`
 * gives "Here's a te". Lets the app show her words as they come.
 */
export function partialReply(text: string): string | undefined {
  const m = /"reply"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(text);
  if (!m) return undefined;
  const body = m[1].replace(/\\(u[0-9a-fA-F]{0,3})?$/, '');
  try {
    return JSON.parse(`"${body}"`) as string;
  } catch {
    return undefined;
  }
}

/** Reads an OpenAI-style event stream: the text as it grows, then how it finished. */
async function readStream(res: Response, onText: (soFar: string) => void) {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  let finish: string | undefined;
  let usage: { prompt_tokens?: number; completion_tokens?: number } | undefined;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      // OpenRouter sends ": OPENROUTER PROCESSING" comments while it waits; only data lines count.
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;
      try {
        const event = JSON.parse(data);
        const choice = event?.choices?.[0];
        const piece = choice?.delta?.content;
        if (typeof piece === 'string' && piece) {
          text += piece;
          onText(text);
        }
        if (choice?.finish_reason) finish = choice.finish_reason;
        if (event?.usage) usage = event.usage;
      } catch {
        // A line split across reads is finished by the next one; anything else is noise.
      }
    }
  }
  return { text, finish, usage };
}

export async function callModel(
  cfg: ModelConfig,
  messages: { role: string; content: string }[],
  /** Given, the reply streams: called with everything written so far, as it grows. */
  onText?: (soFar: string) => void,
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
          ...(onText ? { stream: true } : {}),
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

      let text: string | undefined;
      let finish: string | undefined;
      let usage: { prompt_tokens?: number; completion_tokens?: number } | undefined;
      if (onText) {
        ({ text, finish, usage } = await readStream(res, onText));
      } else {
        const json = await res.json();
        const choice = json?.choices?.[0];
        text = choice?.message?.content;
        finish = choice?.finish_reason;
        usage = json?.usage;
      }

      // Out of room: the JSON stops mid-object. Give it twice the budget, once.
      if (finish === 'length') {
        lastError = `the reply was cut off at ${budget} tokens`;
        budget = Math.min(budget * 2, 8000);
        continue;
      }
      if (typeof text !== 'string' || !text.trim()) {
        lastError = 'the model returned nothing';
        continue;
      }
      return { text, promptTokens: usage?.prompt_tokens, completionTokens: usage?.completion_tokens };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(lastError);
}
