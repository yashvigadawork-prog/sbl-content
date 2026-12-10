import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { getCampaign, getScores } from "@/lib/queries";
import { assetChannelsFor, generateGroup, generateInput, insertAsset, toRow } from "@/lib/assets";
import { LLMUnavailableError } from "@/lib/ai/llm";
import { personaLabel } from "@/lib/personas";
import type { EffortTier } from "@/types";

export const maxDuration = 120;

const Body = z.object({ campaignId: z.string().uuid(), replace: z.boolean().optional() });

/** Writes every asset for the chosen tier: 2 LLM calls (emails, then everything else), run one after another. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "campaignId is required", service: "App" }, { status: 400 });
  const { campaignId, replace } = parsed.data;
  const c = await getCampaign(campaignId);
  if (!c) return NextResponse.json({ error: "Campaign not found", service: "App" }, { status: 404 });
  if (!c.analysis) return NextResponse.json({ error: "Analyse the campaign first", service: "App" }, { status: 400 });
  const scores = await getScores(campaignId);
  if (!scores.length) return NextResponse.json({ error: "Score the channels first", service: "App" }, { status: 400 });

  const existing = await sql`select count(*)::int as n from assets where campaign_id = ${campaignId}`;
  if ((existing[0].n as number) > 0) {
    if (!replace) return NextResponse.json({ error: "This campaign already has assets", service: "App", existing: existing[0].n }, { status: 409 });
    // Only unsent work is replaced; anything that went out stays as the record.
    await sql`delete from assets where campaign_id = ${campaignId} and status in ('draft','rejected','approved')`;
  }

  const channels = assetChannelsFor(scores, c.effort_tier as EffortTier);
  const input = generateInput(c, channels, personaLabel(c.persona ?? "A"));
  const created: string[] = [];
  const dropped: { channel: string; reason: string }[] = [];
  const providers: string[] = [];
  const failures: { group: string; error: string; details?: string }[] = [];

  for (const group of ["email", "social"] as const) {
    try {
      const r = await generateGroup(group, input);
      if (r.provider) providers.push(`${group}: ${r.provider}`);
      dropped.push(...r.dropped);
      for (const g of r.assets) created.push(await insertAsset(campaignId, toRow(g, c.source_text ?? "")));
    } catch (e) {
      failures.push({ group, error: e instanceof Error ? e.message : String(e), details: e instanceof LLMUnavailableError ? e.details : undefined });
    }
  }

  if (!created.length) {
    return NextResponse.json({ error: failures[0]?.error ?? "Nothing was generated", service: "AI", details: failures.map((f) => `${f.group}: ${f.details ?? f.error}`).join(" | ") }, { status: 503 });
  }
  return NextResponse.json({ created: created.length, channels, dropped, providers, failures });
}
