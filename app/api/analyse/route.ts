import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generateJSON } from '@/lib/ai/llm';
import { AnalysisSchema } from '@/lib/ai/schemas';
import { hasDb, sql } from '@/lib/db';
import { extractFromUrl } from '@/lib/extract';
import { fail, failFrom, noDb, readJson } from '@/lib/http';
import { PERSONA_KEYS, personaLabel } from '@/lib/personas';
import { analysePrompt } from '@/lib/prompts';
import { keepVerbatimFacts } from '@/lib/verbatim';
import type { Idea } from '@/types';

export const maxDuration = 60;

const NewBody = z
  .object({
    source_url: z.url().optional(),
    source_text: z.string().trim().min(1).optional(),
    idea_id: z.uuid().optional(),
    persona: z.enum(PERSONA_KEYS as [string, ...string[]]),
    objective: z.string().trim().min(1),
    effort_tier: z.enum(['lean', 'standard', 'aggressive']),
  })
  .refine((b) => [b.source_url, b.source_text, b.idea_id].filter(Boolean).length === 1, {
    message: 'Give exactly one of source_url, source_text or idea_id',
  });
const RetryBody = z.object({ campaignId: z.uuid() });

type CampaignSource = { id: string; source_url: string | null; source_text: string; persona: string; objective: string };

export async function POST(req: Request) {
  if (!hasDb()) return noDb();
  const body = await readJson(req);

  let campaign: CampaignSource;
  if (body && typeof body === 'object' && 'campaignId' in body) {
    const p = RetryBody.safeParse(body);
    if (!p.success) return fail(400, 'Invalid campaignId', 'Analyse', z.prettifyError(p.error));
    try {
      const [row] = await sql`select id, source_url, source_text, persona, objective from campaigns where id = ${p.data.campaignId}`;
      if (!row) return fail(404, 'Campaign not found', 'Analyse');
      if (!row.source_text) return fail(400, 'Campaign has no source text to analyse', 'Analyse');
      campaign = row as CampaignSource;
    } catch (e) {
      return failFrom(e, 'Database');
    }
  } else {
    const p = NewBody.safeParse(body);
    if (!p.success) return fail(400, 'Invalid request', 'Analyse', z.prettifyError(p.error));
    const b = p.data;

    let title: string;
    let sourceText: string;
    let sourceKind = 'original';
    if (b.idea_id) {
      try {
        const [idea] = (await sql`select title, angle, sources from ideas where id = ${b.idea_id}`) as Pick<Idea, 'title' | 'angle' | 'sources'>[];
        if (!idea) return fail(404, 'Idea not found', 'Analyse');
        title = idea.title;
        sourceKind = 'inspired';
        // DECISIONS.md: the idea's title, angle and source links become the source text.
        sourceText = [
          idea.title,
          idea.angle,
          'Sources:',
          ...(idea.sources ?? []).map((s) => `- ${s.title} (${s.source}${s.date ? `, ${s.date.slice(0, 10)}` : ''}): ${s.url}`),
        ].join('\n\n');
      } catch (e) {
        return failFrom(e, 'Database');
      }
    } else if (b.source_url) {
      try {
        ({ title, text: sourceText } = await extractFromUrl(b.source_url));
      } catch (e) {
        return fail(503, (e as Error).message, 'Source URL');
      }
    } else {
      sourceText = b.source_text!;
      title = sourceText.split('\n').find((l) => l.trim())!.trim().slice(0, 120);
    }

    try {
      const [row] = await sql`insert into campaigns (title, source_url, source_text, source_kind, persona, objective, effort_tier)
        values (${title || null}, ${b.source_url ?? null}, ${sourceText}, ${sourceKind}, ${b.persona}, ${b.objective}, ${b.effort_tier})
        returning id`;
      campaign = { id: row.id as string, source_url: b.source_url ?? null, source_text: sourceText, persona: b.persona, objective: b.objective };
    } catch (e) {
      return failFrom(e, 'Database');
    }
  }

  const campaignId = campaign.id;
  let result;
  try {
    result = await generateJSON({
      ...analysePrompt({
        persona: personaLabel(campaign.persona),
        objective: campaign.objective,
        sourceUrl: campaign.source_url,
        sourceText: campaign.source_text,
      }),
      schema: AnalysisSchema,
      label: 'analyse',
    });
  } catch (e) {
    return failFrom(e, 'AI', { campaignId }); // campaign is kept; UI retries with {campaignId}
  }

  const analysis = { ...result.data, quotable_facts: keepVerbatimFacts(result.data.quotable_facts, campaign.source_text) };
  try {
    await sql`update campaigns set analysis = ${JSON.stringify(analysis)},
      title = coalesce(nullif(title, ''), ${analysis.title}) where id = ${campaignId}`;
  } catch (e) {
    return failFrom(e, 'Database', { campaignId });
  }
  return NextResponse.json({ campaignId, analysis, provider: result.provider });
}
