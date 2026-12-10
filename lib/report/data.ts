/**
 * Everything the deck, the .pptx and the stakeholder email show, computed once from our tables.
 * No LLM call here: "What we learned" and "Next steps" come from the rules in code and the stored Next move.
 */
import { sql } from "../db";
import { channelFunnel, costRows, leadBreakdown, type ChannelFunnel, type Range } from "../metrics";
import { buildFindings, storedRecommendation, type Finding } from "../recommend";
import { monthlyCost } from "../scoring";
import { getCampaign } from "../queries";
import { originsFor } from "../state";
import { REVENUE_PER_CUSTOMER } from "../sample/seed";
import { CHANNEL_LABEL } from "../channels";
import { personaLabel } from "../personas";
import type { ReportConfig } from "./config";
import type { AnalyticsChannel, Origin } from "@/types";

export type Split = { live: number; sample: number };
export type ReportData = Awaited<ReturnType<typeof buildReport>>;

const SOURCE: Record<string, string> = { form: "Form", email_reply: "Email reply", comment: "Comment", dm: "DM" };
const POSITION: Record<string, string> = { main_cta: "Main CTA", inline_1: "Inline link", ps: "P.S. link" };

export async function buildReport(c: ReportConfig) {
  const origins = originsFor(c.origin);
  // The "to" day is inclusive.
  const range: Range = { from: `${c.from}T00:00:00+05:30`, to: `${c.to}T23:59:59.999+05:30`, campaignId: c.campaignId };
  const days = Math.round((Date.parse(range.to) - Date.parse(range.from)) / 864e5);
  const toMonth = 30 / days;

  const [campaign, funnel, costs, crm, rules, rec, links] = await Promise.all([
    c.campaignId ? getCampaign(c.campaignId) : null,
    channelFunnel(origins, range),
    costRows(),
    leadBreakdown(origins, c.campaignId, range),
    buildFindings(origins, c.campaignId ?? undefined),
    storedRecommendation(c.origin, c.campaignId),
    sql`select l.code, l.position, a.channel asset_channel, l.channel, count(k.id) filter (where k.origin = 'live')::int live, count(k.id) filter (where k.origin = 'sample')::int sample
      from links l join assets a on a.id = l.asset_id join clicks k on k.code = l.code
      where k.origin = any(${origins}) and k.created_at between ${range.from} and ${range.to} and (${c.campaignId}::uuid is null or l.campaign_id = ${c.campaignId}::uuid)
      group by l.code, a.channel order by count(k.id) desc limit 8`,
  ]);

  const total = (k: keyof Omit<ChannelFunnel, "channel" | "live" | "sample">) => ({
    value: funnel.reduce((s, f) => s + f[k], 0),
    split: { live: funnel.reduce((s, f) => s + f.live[k], 0), sample: funnel.reduce((s, f) => s + f.sample[k], 0) } as Split,
  });
  const totals = {
    posts: total("posts"), impressions: total("impressions"), clicks: total("clicks"), leads: total("leads"),
    sqls: total("sqls"), customers: total("customers"), revenue: total("revenue"),
  };

  const channels = funnel
    .map((f) => ({ channel: f.channel, label: CHANNEL_LABEL[f.channel], impressions: f.impressions, clicks: f.clicks, leads: f.leads, sqls: f.sqls, revenue: f.revenue,
      ctr: f.impressions ? f.clicks / f.impressions : null, leadRate: f.clicks ? f.leads / f.clicks : null, live: f.live, sample: f.sample }))
    .filter((r) => r.impressions || r.clicks || r.leads);

  // Cost-benefit: benchmark monthly cost vs the range's funnel scaled to 30 days.
  const cost = funnel.flatMap((f) => {
    const k = costs.find((r) => r.channel === f.channel);
    if (!k) return [];
    const monthly = monthlyCost(k);
    const leads = f.leads * toMonth, sqls = f.sqls * toMonth, revenue = f.revenue * toMonth;
    return [{
      channel: f.channel, label: CHANNEL_LABEL[f.channel], monthly, leads, sqls, source: k.source_note,
      cpl: leads ? monthly / leads : null, cps: sqls ? monthly / sqls : null,
      ppd: monthly ? (sqls * REVENUE_PER_CUSTOMER) / monthly : null, roi: monthly ? (revenue - monthly) / monthly : null,
    }];
  });
  const monthlyTotal = cost.reduce((s, r) => s + r.monthly, 0);
  const sqlsMonth = totals.sqls.value * toMonth;

  const bySource = Object.entries(crm.bySource.reduce<Record<string, Split>>((m, r) => {
    (m[r.source_type] ??= { live: 0, sample: 0 })[r.origin] += r.n; return m;
  }, {})).map(([k, v]) => ({ source: SOURCE[k] ?? k, n: v.live + v.sample, split: v })).sort((a, b) => b.n - a.n);
  const segments = Object.values(crm.byPersona.reduce<Record<string, { persona: string; label: string; n: number; icpSum: number; sqls: number; origins: Origin[] }>>((m, r) => {
    const p = (m[r.persona] ??= { persona: r.persona, label: personaLabel(r.persona), n: 0, icpSum: 0, sqls: 0, origins: [] });
    p.n += r.n; p.icpSum += r.icp * r.n; p.sqls += r.sqls; if (!p.origins.includes(r.origin)) p.origins.push(r.origin); return m;
  }, {})).map((p) => ({ ...p, icp: Math.round(p.icpSum / p.n), sqlRate: p.sqls / p.n })).sort((a, b) => b.sqlRate - a.sqlRate);

  // What we learned: plain statements computed from the numbers above, then the Next-move rule findings.
  const learned: string[] = [];
  const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
  const byRate = channels.filter((r) => r.clicks >= 10 && r.leadRate !== null).sort((a, b) => b.leadRate! - a.leadRate!);
  if (byRate.length) learned.push(`${byRate[0].label} converts best: ${pct(byRate[0].leadRate!)} of ${byRate[0].clicks.toLocaleString("en-GB")} clicks became leads.`);
  if (byRate.length > 1) { const w = byRate[byRate.length - 1]; learned.push(`${w.label} converts least: ${pct(w.leadRate!)} of ${w.clicks.toLocaleString("en-GB")} clicks.`); }
  const cps = cost.filter((r) => r.cps !== null).sort((a, b) => a.cps! - b.cps!);
  if (cps.length > 1) learned.push(`Cheapest SQLs come from ${cps[0].label} ($${Math.round(cps[0].cps!).toLocaleString("en-US")} each); the most expensive from ${cps[cps.length - 1].label} ($${Math.round(cps[cps.length - 1].cps!).toLocaleString("en-US")}). Costs are benchmark estimates.`);
  if (segments.length && segments[0].n >= 3) learned.push(`${segments[0].label} leads reach SQL most often: ${pct(segments[0].sqlRate)} of ${segments[0].n}.`);
  const findings: Finding[] = rules.findings;

  return {
    config: c, origins, days, generatedAt: new Date().toISOString(),
    campaignTitle: campaign?.title ?? null,
    totals, channels, cost, monthlyTotal, bySource, segments, learned, findings,
    costPerSql: sqlsMonth ? monthlyTotal / sqlsMonth : null,
    pipeline: totals.sqls.value * REVENUE_PER_CUSTOMER,
    recommendation: rec ? { ...rec.value, updatedAt: rec.updated_at } : null,
    enoughForRules: rules.stats.totalClicks >= 10, ruleClicks: rules.stats.totalClicks,
    topLinks: (links as unknown as { code: string; position: string; asset_channel: string; channel: AnalyticsChannel; live: number; sample: number }[])
      .map((l) => ({ ...l, position: POSITION[l.position] ?? l.position, n: l.live + l.sample })),
  };
}
