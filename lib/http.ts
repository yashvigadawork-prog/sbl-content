import { NextResponse } from 'next/server';
import { LLMUnavailableError } from './ai/llm';

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/** Error body shape for every API route: {error, service, details?, ...extra}. */
export function fail(status: number, error: string, service: string, details?: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, service, ...(details ? { details } : {}), ...extra }, { status });
}

/** LLMUnavailableError → 503 AI; anything else → 500 for the given service. */
export function failFrom(e: unknown, service: string, extra?: Record<string, unknown>) {
  if (e instanceof LLMUnavailableError) return fail(503, e.message, 'AI', e.details, extra);
  console.error(`${service} error`, e);
  return fail(500, `${service} error`, service, msg(e), extra);
}

export const noDb = () => fail(503, 'Database is not configured (DATABASE_URL is not set)', 'Database');

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}
