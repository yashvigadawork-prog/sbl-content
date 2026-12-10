import { sql } from "./db";
import type { Campaign, ChannelScore } from "@/types";

export async function getCampaign(id: string): Promise<Campaign | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await sql`select * from campaigns where id = ${id}`;
  return (rows[0] as unknown as Campaign) ?? null;
}

export async function getScores(campaignId: string): Promise<ChannelScore[]> {
  return (await sql`select * from channel_scores where campaign_id = ${campaignId} order by total desc`) as unknown as ChannelScore[];
}

/** Which campaign steps have something in them (for the stepper's checks). */
export async function getCampaignProgress(campaignId: string) {
  const rows = await sql`select
    (select count(*) from channel_scores where campaign_id = ${campaignId})::int as scores,
    (select count(*) from assets where campaign_id = ${campaignId})::int as assets,
    (select count(*) from assets where campaign_id = ${campaignId} and status in ('scheduled','sent','published'))::int as out`;
  return rows[0] as { scores: number; assets: number; out: number };
}
