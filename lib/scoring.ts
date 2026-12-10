// Pure scoring maths for the channel planner (no I/O, no runtime imports, so
// scripts/check-scoring.ts can run it under plain Node type stripping).
import type { Tier } from '../types';

export type CostRow = { ads_usd: number; tools_usd: number; team_hours: number; hourly_rate_usd: number };
export type Factors = {
  icp_fit: number;
  historic_roi: number;
  industry_gap: number;
  trend: number;
  competitor: number;
  cost: number;
};
export type Scored = { score: number; noData: boolean };

export const NEUTRAL = 50;

/** SAMPLE_DATA_SPEC §3: monthly cost = ads + tools + hours × rate. */
export const monthlyCost = (r: CostRow) => r.ads_usd + r.tools_usd + r.team_hours * r.hourly_rate_usd;

/**
 * Min–max scale to [lo, hi], rounded. `invert` makes the smallest value score highest.
 * shortcut: when every value is equal (or only one channel has data) all get the midpoint, since nothing separates them.
 */
export function minMaxScale(values: Record<string, number>, lo = 20, hi = 90, invert = false): Record<string, number> {
  const nums = Object.values(values);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(values)) {
    const t = max === min ? 0.5 : (v - min) / (max - min);
    out[k] = Math.round(lo + (invert ? 1 - t : t) * (hi - lo));
  }
  return out;
}

/** Fills channels missing from `scaled` with 50 + noData. */
function withNeutral(channels: readonly string[], scaled: Record<string, number>): Record<string, Scored> {
  return Object.fromEntries(
    channels.map((c) => [c, c in scaled ? { score: scaled[c], noData: false } : { score: NEUTRAL, noData: true }]),
  );
}

/**
 * Historic ROI over 90 days: (revenue − 3 × monthly cost) ÷ (3 × monthly cost), scaled 20–90.
 * Needs both a history row (revenue90 has the channel) and a cost row with cost > 0.
 */
export function historicRoiScores(
  channels: readonly string[],
  revenue90: Record<string, number>,
  monthly: Record<string, number>,
): Record<string, Scored> {
  const roi: Record<string, number> = {};
  for (const c of channels) {
    const cost = (monthly[c] ?? 0) * 3;
    if (c in revenue90 && cost > 0) roi[c] = (revenue90[c] - cost) / cost;
  }
  return withNeutral(channels, minMaxScale(roi));
}

/** Monthly cost scaled 20–90, cheaper = higher. */
export function costScores(channels: readonly string[], monthly: Record<string, number>): Record<string, Scored> {
  const have = Object.fromEntries(channels.filter((c) => c in monthly).map((c) => [c, monthly[c]]));
  return withNeutral(channels, minMaxScale(have, 20, 90, true));
}

const STOPWORDS = new Set(
  'about above after again against among being below between could doesn during every first having their there these those through under until where which while would should other others where whose within without because before using people things thing really since still yours yourself content'.split(
    ' ',
  ),
);

/** Lowercase words of 5+ letters, minus stopwords, deduped. */
export function significantWords(texts: string[]): string[] {
  const words = texts.join(' ').toLowerCase().match(/[a-z]{5,}/g) ?? [];
  return [...new Set(words.filter((w) => !STOPWORDS.has(w)))];
}

/** Share (0–100, rounded) of titles that mention any of the words. 0 titles → 0. */
export function trendShare(titles: string[], words: string[]): number {
  if (!titles.length || !words.length) return 0;
  const hits = titles.filter((t) => {
    const l = t.toLowerCase();
    return words.some((w) => l.includes(w));
  }).length;
  return Math.round((hits / titles.length) * 100);
}

export function totalScore(f: Factors): number {
  return Math.round(
    0.25 * f.icp_fit + 0.2 * f.historic_roi + 0.15 * f.industry_gap + 0.15 * f.trend + 0.1 * f.competitor + 0.15 * f.cost,
  );
}

/** Rank by total (ties: higher icp_fit). Ranks 1–3 primary, 4–6 secondary, rest experimental. Email never below secondary. */
export function assignTiers<T extends { channel: string; total: number; icp_fit: number }>(rows: T[]): (T & { tier: Tier })[] {
  return [...rows]
    .sort((a, b) => b.total - a.total || b.icp_fit - a.icp_fit)
    .map((r, i) => {
      const tier: Tier = i < 3 ? 'primary' : i < 6 ? 'secondary' : 'experimental';
      return { ...r, tier: r.channel === 'email' && tier === 'experimental' ? 'secondary' : tier };
    });
}
