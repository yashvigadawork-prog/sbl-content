/**
 * Every number the Measure screens show, filtered by origin.
 * Channel-level funnel (Dashboard, report deck): sample = channel_history; live = our own clicks / leads / assets tables.
 * They are never mixed into one row without the split, so each number can say "12 live · 48 sample".
 */
import { sql } from "./db";
import { REVENUE_PER_CUSTOMER } from "./sample/seed";
import { getState } from "./state";

/** Assets have no origin column; the sample campaign's assets are the sample ones (seed.ts records its id). */
const sampleCampaignId = async () => (await getState<{ campaignId: string }>("sample_campaign"))?.value.campaignId ?? null;
import type { AnalyticsChannel, Origin } from "@/types";

export const CHANNELS: AnalyticsChannel[] = ["email", "linkedin", "x", "seo_blog_aeo", "short_video", "paid_ads"];
const KEYS = ["posts", "impressions", "clicks", "leads", "sqls", "customers", "revenue"] as const;
export type FunnelKey = (typeof KEYS)[number];
export type Funnel = Record<FunnelKey, number>;
export interface ChannelFunnel extends Funnel { channel: AnalyticsChannel; live: Funnel; sample: Funnel }

const zero = (): Funnel => ({ posts: 0, impressions: 0, clicks: 0, leads: 0, sqls: 0, customers: 0, revenue: 0 });
const num = (v: unknown) => Number(v ?? 0);

export type Range = { from: string; to: string; campaignId?: string | null };
export const last90 = (): Range => ({ from: new Date(Date.now() - 90 * 864e5).toISOString(), to: new Date().toISOString() });

/**
 * All campaigns: sample = channel_history, live = our tables.
 * One campaign: channel_history isn't per campaign, so both origins come from our tables (clicks, leads, assets).
 */
export async function channelFunnel(origins: Origin[], range: Range = last90()): Promise<ChannelFunnel[]> {
  const rows = new Map(CHANNELS.map((c) => [c, { live: zero(), sample: zero() }]));
  const { from, to } = range;
  const cid = range.campaignId ?? null;
  if (origins.includes("sample") && !cid) {
    const h = await sql`select channel, sum(posts) posts, sum(impressions) impressions, sum(clicks) clicks, sum(leads) leads, sum(sqls) sqls,
      sum(customers) customers, sum(revenue_usd) revenue from channel_history where origin = 'sample' and day between ${from}::date and ${to}::date group by channel`;
    for (const r of h) { const t = rows.get(r.channel as AnalyticsChannel); if (t) for (const k of KEYS) t.sample[k] = num(r[k]); }
  }
  const tableOrigins = origins.filter((o) => o === "live" || cid);
  if (tableOrigins.length) {
    const sid = await sampleCampaignId();
    const [posts, clicks, leads] = await Promise.all([
      sql`select channel, case when campaign_id = ${sid}::uuid then 'sample' else 'live' end origin, count(*) n from assets
        where status in ('scheduled','sent','published') and (${cid}::uuid is null or campaign_id = ${cid}::uuid)
        and coalesce(sent_at, scheduled_for, created_at) between ${from} and ${to} group by 1, 2`,
      sql`select k.channel, k.origin, count(*) n from clicks k join links l on l.code = k.code
        where k.origin = any(${tableOrigins}) and k.created_at between ${from} and ${to} and (${cid}::uuid is null or l.campaign_id = ${cid}::uuid) group by 1, 2`,
      sql`select channel, origin, count(*) n, count(*) filter (where stage in ('sql','customer')) sqls, count(*) filter (where stage = 'customer') customers
        from leads where origin = any(${tableOrigins}) and created_at between ${from} and ${to} and channel is not null
        and (${cid}::uuid is null or campaign_id = ${cid}::uuid) group by 1, 2`,
    ]);
    const toAnalytics = (c: string) => (c.startsWith("email_") ? "email" : c === "x_thread" ? "x" : c) as AnalyticsChannel;
    const slot = (ch: string, o: unknown) => (tableOrigins.includes(o as Origin) ? rows.get(ch as AnalyticsChannel)?.[o as Origin] : undefined);
    for (const r of posts) { const t = slot(toAnalytics(r.channel as string), r.origin); if (t) t.posts += num(r.n); }
    for (const r of clicks) { const t = slot(r.channel as string, r.origin); if (t) t.clicks += num(r.n); }
    for (const r of leads) {
      const t = slot(r.channel as string, r.origin);
      if (t) Object.assign(t, { leads: num(r.n), sqls: num(r.sqls), customers: num(r.customers), revenue: num(r.customers) * REVENUE_PER_CUSTOMER });
    }
  }
  return CHANNELS.map((channel) => {
    const { live, sample } = rows.get(channel)!;
    const total = Object.fromEntries(KEYS.map((k) => [k, live[k] + sample[k]])) as Funnel;
    return { channel, ...total, live, sample };
  });
}

export async function costRows() {
  const r = await sql`select channel, ads_usd, tools_usd, team_hours, hourly_rate_usd, source_note from channel_costs`;
  return r.map((x) => ({ channel: x.channel as AnalyticsChannel, ads_usd: num(x.ads_usd), tools_usd: num(x.tools_usd), team_hours: num(x.team_hours), hourly_rate_usd: num(x.hourly_rate_usd), source_note: x.source_note as string }));
}

/** CRM-table views: leads by source and lead quality by ICP segment (persona). */
export async function leadBreakdown(origins: Origin[], campaignId?: string | null, range?: Range) {
  const byCampaign = campaignId ?? null;
  const from = range?.from ?? "1970-01-01", to = range?.to ?? "2999-01-01";
  const [bySource, byPersona] = await Promise.all([
    sql`select source_type, coalesce(channel, 'direct') channel, origin, count(*)::int n from leads
      where origin = any(${origins}) and created_at between ${from} and ${to} and (${byCampaign}::uuid is null or campaign_id = ${byCampaign}::uuid) group by 1, 2, 3`,
    sql`select persona, origin, count(*)::int n, round(avg(icp_score))::int icp, count(*) filter (where stage in ('sql','customer'))::int sqls from leads
      where origin = any(${origins}) and persona is not null and created_at between ${from} and ${to} and (${byCampaign}::uuid is null or campaign_id = ${byCampaign}::uuid) group by 1, 2`,
  ]);
  return {
    bySource: bySource as unknown as { source_type: string; channel: string; origin: Origin; n: number }[],
    byPersona: byPersona as unknown as { persona: string; origin: Origin; n: number; icp: number; sqls: number }[],
  };
}

/** Results page: clicks per link (asset × position), from the clicks table. */
export async function campaignLinks(campaignId: string, origins: Origin[]) {
  const r = await sql`select l.code, l.position, l.channel, l.asset_id, a.channel asset_channel, a.status, a.meta->'buffer_metrics' buffer_metrics,
      count(c.id) filter (where c.origin = 'live')::int live, count(c.id) filter (where c.origin = 'sample')::int sample
    from links l join assets a on a.id = l.asset_id
    left join clicks c on c.code = l.code and c.origin = any(${origins})
    where l.campaign_id = ${campaignId} group by l.code, a.id order by a.channel, l.position`;
  return r as unknown as { code: string; position: string; channel: AnalyticsChannel; asset_id: string; asset_channel: string; status: string; buffer_metrics: unknown; live: number; sample: number }[];
}

/** Recommendation inputs (Prompt C "code first"): clicks, leads, lead rate per channel, email clicks per link position. */
export async function recommendStats(origins: Origin[], campaignId?: string) {
  const c = campaignId ?? null;
  const sid = await sampleCampaignId();
  const [clicks, leads, positions, published] = await Promise.all([
    sql`select k.channel, count(*)::int n from clicks k join links l on l.code = k.code where k.origin = any(${origins}) and (${c}::uuid is null or l.campaign_id = ${c}::uuid) group by 1`,
    sql`select channel, count(*)::int n, count(*) filter (where stage in ('sql','customer'))::int sqls from leads where origin = any(${origins}) and channel is not null and (${c}::uuid is null or campaign_id = ${c}::uuid) group by 1`,
    sql`select l.position, count(*)::int n from clicks k join links l on l.code = k.code where k.origin = any(${origins}) and l.channel = 'email' and (${c}::uuid is null or l.campaign_id = ${c}::uuid) group by 1`,
    sql`select channel, count(*)::int n from assets where status in ('scheduled','sent','published') and (${c}::uuid is null or campaign_id = ${c}::uuid)
      and (case when campaign_id = ${sid}::uuid then 'sample' else 'live' end) = any(${origins}) group by 1`,
  ]);
  const get = (rows: Record<string, unknown>[], ch: string) => num(rows.find((r) => r.channel === ch)?.n);
  const toAnalytics = (x: string) => (x.startsWith("email_") ? "email" : x === "x_thread" ? "x" : x);
  const channels = CHANNELS.map((ch) => {
    const cl = get(clicks, ch), ld = get(leads, ch), sq = num(leads.find((r) => r.channel === ch)?.sqls);
    const pub = published.filter((p) => toAnalytics(p.channel as string) === ch).reduce((s, p) => s + num(p.n), 0);
    return { channel: ch, published: pub, clicks: cl, leads: ld, sqls: sq, lead_rate: cl ? +(ld / cl).toFixed(3) : null };
  });
  const emailPositions = Object.fromEntries(positions.map((p) => [p.position as string, num(p.n)]));
  return { channels, emailPositions, totalClicks: channels.reduce((s, x) => s + x.clicks, 0), totalLeads: channels.reduce((s, x) => s + x.leads, 0) };
}
