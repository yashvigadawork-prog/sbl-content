import { NextResponse } from 'next/server';
import { z } from 'zod';
import { hasDb, sql } from '@/lib/db';
import { fail, failFrom, noDb, readJson } from '@/lib/http';

const Body = z.object({ effort_tier: z.enum(['lean', 'standard', 'aggressive']) });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!hasDb()) return noDb();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return fail(400, 'Invalid campaign id', 'Campaigns');
  const p = Body.safeParse(await readJson(req));
  if (!p.success) return fail(400, 'effort_tier must be lean, standard or aggressive', 'Campaigns', z.prettifyError(p.error));
  try {
    const rows = await sql`update campaigns set effort_tier = ${p.data.effort_tier} where id = ${id} returning id`;
    if (!rows.length) return fail(404, 'Campaign not found', 'Campaigns');
    return NextResponse.json({ ok: true });
  } catch (e) {
    return failFrom(e, 'Database');
  }
}
