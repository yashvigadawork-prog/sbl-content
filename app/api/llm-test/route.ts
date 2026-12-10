import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { generateJSON, LLMUnavailableError } from '@/lib/ai/llm';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // a Gemini 429 costs a 10s wait before Groq

const TestSchema = z.object({ ok: z.literal(true), provider_note: z.string() });

// GET /api/llm-test            → Gemini first
// GET /api/llm-test?force=groq → Gemini forced to fail, proves the Groq fallback
export async function GET(req: NextRequest) {
  const forceGeminiFail = req.nextUrl.searchParams.get('force') === 'groq';
  try {
    const { provider, model } = await generateJSON({
      system: 'You are a health check. Reply with JSON only.',
      user: 'Return {"ok":true,"provider_note":"..."} where provider_note is a few words naming which model you are.',
      schema: TestSchema,
      label: 'llm-test',
      temperature: 0,
      forceGeminiFail,
    });
    return NextResponse.json({ ok: true, provider, model });
  } catch (e) {
    const details = e instanceof LLMUnavailableError ? e.details : undefined;
    const error = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ ok: false, error, details }, { status: 503 });
  }
}
