import { NextResponse } from 'next/server';
import { generateJSON } from '@/lib/ai/llm';
import { IdeasSchema } from '@/lib/ai/schemas';
import { hasDb, sql } from '@/lib/db';
import { fail, failFrom, noDb } from '@/lib/http';
import { ideasPrompt } from '@/lib/prompts';
import { getSignals, type Signal } from '@/lib/trends';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST() {
  if (!hasDb()) return noDb();

  const { signals, feeds } = await getSignals();
  if (!signals.length) return fail(503, 'No live signals could be fetched', 'Trend sources', undefined, { feeds });

  let result;
  try {
    result = await generateJSON({ ...ideasPrompt({ trendItems: signals }), schema: IdeasSchema, label: 'ideas' });
  } catch (e) {
    return failFrom(e, 'AI');
  }

  // Ideas must cite real signals: drop any idea with no sources or with a URL we didn't give the model.
  const byUrl = new Map(signals.map((s) => [s.url, s]));
  const cited = result.data.ideas
    .filter((i) => i.source_urls.length > 0 && i.source_urls.every((u) => byUrl.has(u)))
    .map((i) => ({ ...i, sources: [...new Set(i.source_urls)].map((u) => byUrl.get(u) as Signal) }))
    .slice(0, 5);
  if (!cited.length)
    return fail(503, 'The AI returned no ideas that cite a real signal', 'AI', `${result.data.ideas.length} ideas dropped`);

  try {
    const ideas = [];
    for (const i of cited) {
      const [row] = await sql`insert into ideas (title, angle, why_now, sources, persona)
        values (${i.title}, ${i.angle}, ${i.why_now}, ${JSON.stringify(i.sources)}, ${i.persona}) returning id`;
      ideas.push({ id: row.id as string, title: i.title, angle: i.angle, why_now: i.why_now, persona: i.persona, sources: i.sources });
    }
    return NextResponse.json({ ideas, signalCount: signals.length, feeds });
  } catch (e) {
    return failFrom(e, 'Database');
  }
}
