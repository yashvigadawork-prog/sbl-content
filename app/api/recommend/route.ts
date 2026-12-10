import { NextResponse } from "next/server";
import { z } from "zod";
import { recommend } from "@/lib/recommend";
import { getOriginFilter, originsFor } from "@/lib/state";
import { LLMUnavailableError } from "@/lib/ai/llm";

export const maxDuration = 60;

/** Next move for the dashboard ({}) or one campaign ({campaignId}), for the current Live/Sample/All filter. */
export async function POST(req: Request) {
  const p = z.object({ campaignId: z.string().uuid().optional() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Invalid request", service: "App" }, { status: 400 });
  const filter = await getOriginFilter();
  try {
    return NextResponse.json(await recommend(filter, originsFor(filter), p.data.campaignId));
  } catch (e) {
    const msg = e instanceof LLMUnavailableError ? "AI is rate-limited, try again in a minute" : e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg, service: "AI" }, { status: 502 });
  }
}
