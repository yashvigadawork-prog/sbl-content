import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generateJSON } from '@/lib/ai/llm';
import { AnalysisSchema, PLAN_CHANNELS, PlanSchema } from '@/lib/ai/schemas';
import { hasDb, query, sql } from '@/lib/db';
import { fail, failFrom, noDb, readJson } from '@/lib/http';
import { planPrompt } from '@/lib/prompts';
import {
  assignTiers,
  costScores,
  historicRoiScores,
  monthlyCost,
  NEUTRAL,
  significantWords,
  totalScore,
  trendShare,
} from '@/lib/scoring';
import { DEFAULT_KEYWORDS, getSignals, type FeedStatus, type Signal } from '@/lib/trends';

export const maxDuration = 60;

const Body = z.object({ campaignId: z.uuid() });

function competitorNotes(feeds: FeedStatus[], signals: Signal[]): string {
  const ok = feeds.filter((f) => f.ok);
  if (!ok.length) return `None of the ${feeds.length} competitor blog feeds responded: no signal.`;
  const lines = ok.map((f) => {
    const titles = signals.filter((s) => s.source === f.domain).map((s) => `"${s.title}"`);
    return `${f.domain}: ${titles.length ? titles.join('; ') : 'feed responded, no recent posts in the signal set'}`;
  });
  const silent = feeds.filter((f) => !f.ok).map((f) => f.domain);
  return `Competitor blog feeds that responded (${ok.length} of ${feeds.length}), with recent post titles:\n${lines.join('\n')}${
    silent.length ? `\nNo feed found for: ${silent.join(', ')}.` : ''
  }`;
}

export async function POST(req: Request) {
  if (!hasDb()) return noDb();
  const p = Body.safeParse(await readJson(req));
  if (!p.success) return fail(400, 'Invalid request: campaignId (uuid) is required', 'Plan', z.prettifyError(p.error));
  const { campaignId } = p.data;

  let analysis;
  const revenue90: Record<string, number> = {};
  const monthly: Record<string, number> = {};
  try {
    const [c] = await sql`select analysis from campaigns where id = ${campaignId}`;
    if (!c) return fail(404, 'Campaign not found', 'Plan');
    const a = AnalysisSchema.safeParse(c.analysis);
    if (!a.success) return fail(400, 'Campaign has no analysis yet: run /api/analyse first', 'Plan');
    analysis = a.data;

    // Historic ROI uses sample history (all origins), the 90 days ending today.
    const hist = await sql`select channel, sum(revenue_usd)::float8 as revenue from channel_history
      where day >= current_date - 90 group by channel`;
    for (const h of hist) revenue90[h.channel as string] = Number(h.revenue ?? 0);
    const costs = await sql`select channel, ads_usd, tools_usd, team_hours, hourly_rate_usd from channel_costs`;
    for (const r of costs)
      monthly[r.channel as string] = monthlyCost({
        ads_usd: Number(r.ads_usd ?? 0),
        tools_usd: Number(r.tools_usd ?? 0),
        team_hours: Number(r.team_hours ?? 0),
        hourly_rate_usd: Number(r.hourly_rate_usd ?? 25), // DECISIONS.md default rate
      });
  } catch (e) {
    return failFrom(e, 'Database');
  }

  const roi = historicRoiScores(PLAN_CHANNELS, revenue90, monthly);
  const cost = costScores(PLAN_CHANNELS, monthly);

  // shortcut: HN keywords = top 4 significant words from the key ideas + the default topic keywords,
  // so the share below has an industry-wide denominator. Upgrade to per-idea phrase queries if too noisy.
  const words = significantWords(analysis.key_ideas);
  const { signals, feeds } = await getSignals([...new Set([...words.slice(0, 4), ...DEFAULT_KEYWORDS])]);
  const share = trendShare(signals.map((s) => s.title), words);
  const noSignal = signals.length === 0;

  let result;
  try {
    result = await generateJSON({
      ...planPrompt({
        analysis,
        historicRoiScores: Object.fromEntries(PLAN_CHANNELS.map((c) => [c, roi[c].score])),
        costScores: Object.fromEntries(PLAN_CHANNELS.map((c) => [c, cost[c].score])),
        trendItems: signals,
        trendShare: noSignal ? undefined : share,
        competitorNotes: competitorNotes(feeds, signals),
      }),
      schema: PlanSchema,
      label: 'plan',
    });
  } catch (e) {
    return failFrom(e, 'AI');
  }

  const llm = new Map(result.data.channels.map((c) => [c.channel, c]));
  const rows = assignTiers(
    PLAN_CHANNELS.map((channel) => {
      const l = llm.get(channel);
      let reason = l?.reason ?? 'No AI score returned for this channel; neutral 50 used.';
      if (noSignal && !/no signal/i.test(reason)) reason += ' Trend: no signal.';
      const f = {
        icp_fit: l?.icp_fit ?? NEUTRAL,
        historic_roi: roi[channel].score,
        industry_gap: l?.industry_gap ?? NEUTRAL,
        trend: noSignal ? NEUTRAL : (l?.trend ?? NEUTRAL),
        competitor: l?.competitor ?? NEUTRAL,
        cost: cost[channel].score,
      };
      return {
        channel,
        ...f,
        total: totalScore(f),
        reason,
        noData: { historic_roi: roi[channel].noData, cost: cost[channel].noData, trend: noSignal || !l },
      };
    }),
  );

  const planMeta = {
    noData: Object.fromEntries(rows.map((r) => [r.channel, r.noData])),
    signalCount: signals.length,
    trendShare: noSignal ? null : share,
    provider: result.provider,
    planned_at: new Date().toISOString(),
  };
  try {
    // One statement: replace the campaign's scores and merge plan_meta into the analysis jsonb.
    await query(
      `with d as (delete from channel_scores where campaign_id = $1::uuid),
       u as (update campaigns set analysis = coalesce(analysis, '{}'::jsonb) || jsonb_build_object('plan_meta', $3::jsonb) where id = $1::uuid)
       insert into channel_scores (campaign_id, channel, icp_fit, historic_roi, industry_gap, trend, competitor, cost, total, tier, reason)
       select $1::uuid, x.channel, x.icp_fit, x.historic_roi, x.industry_gap, x.trend, x.competitor, x.cost, x.total, x.tier, x.reason
       from jsonb_to_recordset($2::jsonb) as x(channel text, icp_fit int, historic_roi int, industry_gap int, trend int,
         competitor int, cost int, total int, tier text, reason text)`,
      [campaignId, JSON.stringify(rows), JSON.stringify(planMeta)],
    );
  } catch (e) {
    return failFrom(e, 'Database');
  }

  return NextResponse.json({ scores: rows, provider: result.provider });
}
