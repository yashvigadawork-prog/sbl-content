import { NextResponse } from 'next/server';
import { z } from 'zod';
import { hasDb, sql } from '@/lib/db';
import { fail, failFrom, noDb } from '@/lib/http';

export const dynamic = 'force-dynamic';

type NoData = { historic_roi: boolean; cost: boolean; trend: boolean };
const NO_FLAGS: NoData = { historic_roi: false, cost: false, trend: false };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!hasDb()) return noDb();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return fail(400, 'Invalid campaign id', 'Campaigns');
  try {
    const [row] = await sql`select * from campaigns where id = ${id}`;
    if (!row) return fail(404, 'Campaign not found', 'Campaigns');
    const { analysis: raw, ...campaign } = row;
    const { plan_meta, ...analysis } = (raw ?? {}) as { plan_meta?: { noData?: Record<string, NoData> } };
    const scores = await sql`select channel, icp_fit, historic_roi, industry_gap, trend, competitor, cost, total, tier, reason
      from channel_scores where campaign_id = ${id} order by total desc, icp_fit desc`;
    return NextResponse.json({
      campaign,
      analysis: raw ? analysis : null,
      scores: scores.map((s) => ({ ...s, noData: plan_meta?.noData?.[s.channel as string] ?? NO_FLAGS })),
    });
  } catch (e) {
    return failFrom(e, 'Database');
  }
}
