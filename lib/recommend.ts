/**
 * Prompt C, "code first": the rules below decide the finding and the dial; the LLM only words it.
 * Dials are tried cheapest first (messaging → value prop → channel → ICP) and only one changes.
 */
import { generateJSON } from "./ai/llm";
import { RecommendSchema, type Recommend } from "./ai/schemas";
import { recommendPrompt } from "./prompts";
import { channelFunnel, costRows, recommendStats } from "./metrics";
import { monthlyCost } from "./scoring";
import { getState, setState } from "./state";
import type { Origin, OriginFilter } from "@/types";

export type Dial = "messaging" | "value_prop" | "channel" | "icp" | "none";
export type Finding = { rule: string; dial: Dial; detail: string };
export type StoredRecommendation = {
  filter: OriginFilter; campaignId: string | null; totalClicks: number; findings: Finding[];
  fired: Finding | null; result: Recommend | null; notEnoughData: boolean;
};

const ORDER: Dial[] = ["messaging", "value_prop", "channel", "icp"];
export const MIN_CLICKS = 10;

export async function buildFindings(origins: Origin[], campaignId?: string) {
  const s = await recommendStats(origins, campaignId);
  const f: Finding[] = [];
  if (s.totalClicks < MIN_CLICKS) return { stats: s, findings: f };
  for (const c of s.channels) {
    if (c.published > 0 && c.clicks < 5) f.push({ rule: "Published but few clicks", dial: "messaging", detail: `${c.channel}: ${c.published} published, ${c.clicks} clicks` });
    if (c.clicks >= 10 && c.leads === 0) f.push({ rule: "Clicks but no leads", dial: "value_prop", detail: `${c.channel}: ${c.clicks} clicks, 0 leads` });
  }
  const ps = s.emailPositions.ps ?? 0;
  const main = s.emailPositions.main_cta ?? 0;
  if (ps > main) f.push({ rule: "Email P.S. link beats main CTA", dial: "messaging", detail: `P.S. ${ps} clicks vs main CTA ${main}` });
  const top = [...s.channels].sort((a, b) => b.leads - a.leads)[0];
  if (s.totalLeads >= 3 && top.leads / s.totalLeads >= 0.5) f.push({ rule: "One channel brings most leads", dial: "channel", detail: `${top.channel}: ${top.leads} of ${s.totalLeads} leads` });
  for (const c of s.channels) {
    if (c.leads >= 5 && c.sqls === 0) f.push({ rule: "Leads that never activate", dial: "icp", detail: `${c.channel}: ${c.leads} leads, 0 reached SQL` });
  }
  // Cost-benefit rule: monthly cost per SQL by channel (benchmark costs; 90-day funnel scaled to 30 days). Flags a 2× gap.
  if (!campaignId) {
    const [funnel, costs] = await Promise.all([channelFunnel(origins), costRows()]);
    const cps = funnel
      .flatMap((c) => {
        const row = costs.find((r) => r.channel === c.channel);
        const sqls = (c.sqls * 30) / 90;
        return row && sqls > 0 ? [{ channel: c.channel, cps: monthlyCost(row) / sqls }] : [];
      })
      .sort((a, b) => a.cps - b.cps);
    const best = cps[0];
    const worst = cps[cps.length - 1];
    if (cps.length >= 2 && worst.cps >= 2 * best.cps)
      f.push({ rule: "Cost-benefit: cost per SQL gap", dial: "channel", detail: `${best.channel} $${best.cps.toFixed(0)} per SQL vs ${worst.channel} $${worst.cps.toFixed(0)}` });
  }
  f.sort((a, b) => ORDER.indexOf(a.dial) - ORDER.indexOf(b.dial));
  return { stats: s, findings: f };
}

export const recommendKey = (filter: OriginFilter, campaignId?: string | null) => `recommend:${campaignId ?? "all"}:${filter}`;

export async function recommend(filter: OriginFilter, origins: Origin[], campaignId?: string): Promise<StoredRecommendation> {
  const { stats, findings } = await buildFindings(origins, campaignId);
  const base = { filter, campaignId: campaignId ?? null, totalClicks: stats.totalClicks, findings, fired: findings[0] ?? null };
  // Under 10 clicks the rule is "Not enough data yet": no LLM call, no guess.
  let rec: StoredRecommendation;
  if (stats.totalClicks < MIN_CLICKS) {
    rec = { ...base, result: null, notEnoughData: true };
  } else {
    // One dial at a time: the cheapest finding is the one to act on; the others are context.
    const ruleFindings = { act_on: base.fired, other_findings: findings.slice(1) };
    const { data } = await generateJSON({ label: "recommend", schema: RecommendSchema, ...recommendPrompt({ stats, ruleFindings }) });
    // The dial is decided by the rule in code, never by the model.
    rec = { ...base, notEnoughData: false, result: { ...data, dial_changed: base.fired?.dial ?? "none" } };
  }
  await setState(recommendKey(filter, campaignId), rec);
  return rec;
}

export const storedRecommendation = (filter: OriginFilter, campaignId?: string | null) =>
  getState<StoredRecommendation>(recommendKey(filter, campaignId));
