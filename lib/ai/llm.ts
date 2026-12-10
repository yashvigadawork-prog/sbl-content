import { ApiError, GoogleGenAI } from '@google/genai';
import { z } from 'zod';

export class LLMUnavailableError extends Error {
  details: string;
  constructor(details: string) {
    // Say what actually failed: a missing key is a setup problem, not a rate limit.
    super(
      /GEMINI_API_KEY not set/.test(details)
        ? 'AI is not configured: GEMINI_API_KEY is missing on this server'
        : /429|RESOURCE_EXHAUSTED|rate/i.test(details)
          ? 'AI is rate-limited, try again in a minute'
          : 'AI is unavailable right now (see details)',
    );
    this.name = 'LLMUnavailableError';
    this.details = details;
  }
}

export function trimSource(text: string, max = 12000): string {
  return text.length > max ? text.slice(0, max) : text;
}

type Provider = 'gemini' | 'groq';
type CallFn = (user: string) => Promise<string>;

export type GenerateJSONOptions<T> = {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  label: string;
  temperature?: number;
  forceGeminiFail?: boolean;
};

// Free-tier limits are low: every LLM call in this server instance runs one after another.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const short = (s: string, n = 300) => (s.length > n ? `${s.slice(0, n)}…` : s);
const errMsg = (e: unknown) => short(e instanceof Error ? e.message : String(e));

const geminiClients = new Map<string, GoogleGenAI>();

function geminiCaller(system: string, temperature: number, model: string, apiKey = process.env.GEMINI_API_KEY!): CallFn {
  if (!geminiClients.has(apiKey)) geminiClients.set(apiKey, new GoogleGenAI({ apiKey }));
  const ai = geminiClients.get(apiKey)!;
  const once: CallFn = async (user) => {
    const res = await ai.models.generateContent({
      model,
      contents: user,
      config: { systemInstruction: system, responseMimeType: 'application/json', temperature },
    });
    const text = res.text;
    if (!text) throw new Error('Gemini returned an empty response');
    return text;
  };
  return async (user) => {
    try {
      return await once(user);
    } catch (e) {
      const is429 =
        (e instanceof ApiError && e.status === 429) || /RESOURCE_EXHAUSTED|\b429\b/.test(errMsg(e));
      if (!is429) throw e;
      await sleep(10_000);
      return once(user);
    }
  };
}

function groqCaller(system: string, temperature: number, model: string): CallFn {
  return async (user) => {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Groq HTTP ${res.status}: ${short(await res.text())}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
    const text = json.choices?.[0]?.message?.content;
    if (!text) throw new Error('Groq returned an empty response');
    return text;
  };
}

function parseJSON(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return JSON.parse((fenced ? fenced[1] : text).trim());
}

/** Calls the provider, validates; on invalid output retries once with the error appended. */
async function callValidated<T>(call: CallFn, opts: GenerateJSONOptions<T>): Promise<T> {
  let user = opts.user;
  let problem = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await call(user);
    let parsed: unknown;
    try {
      parsed = parseJSON(text);
    } catch (e) {
      problem = `Reply was not valid JSON: ${errMsg(e)}`;
      user = `${opts.user}\n\nYour previous reply failed: ${problem}\nReturn valid JSON only.`;
      continue;
    }
    const result = opts.schema.safeParse(parsed);
    if (result.success) return result.data;
    problem = z.prettifyError(result.error);
    user = `${opts.user}\n\nYour previous reply failed schema validation:\n${problem}\nFix these errors and return the corrected JSON only.`;
  }
  throw new Error(`invalid output after retry: ${short(problem, 500)}`);
}

export function generateJSON<T>(
  opts: GenerateJSONOptions<T>,
): Promise<{ data: T; provider: Provider; model: string }> {
  return enqueue(async () => {
    const temperature = opts.temperature ?? 0.7;
    const errors: string[] = [];

    const geminiModel = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash';
    if (opts.forceGeminiFail) errors.push('gemini: forced failure (test)');
    else if (!process.env.GEMINI_API_KEY) errors.push('gemini: GEMINI_API_KEY not set');
    else {
      try {
        const data = await callValidated(geminiCaller(opts.system, temperature, geminiModel), opts);
        return { data, provider: 'gemini' as const, model: geminiModel };
      } catch (e) {
        errors.push(`gemini (${geminiModel}): ${errMsg(e)}`);
      }
    }

    const groqModel = process.env.GROQ_MODEL ?? 'openai/gpt-oss-120b';
    if (!process.env.GROQ_API_KEY) errors.push('groq: GROQ_API_KEY not set');
    else {
      try {
        const data = await callValidated(groqCaller(opts.system, temperature, groqModel), opts);
        return { data, provider: 'groq' as const, model: groqModel };
      } catch (e) {
        errors.push(`groq (${groqModel}): ${errMsg(e)}`);
      }
    }

    // Last resort when Groq is unavailable: Gemini's smaller model, on GEMINI_API_KEY_2 if set, has its own free-tier quota.
    const liteModel = process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-3.5-flash-lite';
    if (process.env.GEMINI_API_KEY && liteModel !== geminiModel) {
      try {
        // A second key (another Google project) has its own quota; prefer it for the fallback.
        const data = await callValidated(geminiCaller(opts.system, temperature, liteModel, process.env.GEMINI_API_KEY_2 || process.env.GEMINI_API_KEY), opts);
        return { data, provider: 'gemini' as const, model: liteModel };
      } catch (e) {
        errors.push(`gemini fallback (${liteModel}): ${errMsg(e)}`);
      }
    }

    const details = `[${opts.label}] ${errors.join(' | ')}`;
    console.error('LLM unavailable', details);
    throw new LLMUnavailableError(details);
  });
}
