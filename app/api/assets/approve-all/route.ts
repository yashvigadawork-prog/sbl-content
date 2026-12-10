import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { getCampaign } from "@/lib/queries";
import { approveWithLinks } from "@/lib/approve";
import type { Asset } from "@/types";

/** "Approve all that pass checks": drafts with every check green and no unverified claims (DECISIONS: those can't be bulk-approved). */
export async function POST(req: Request) {
  const p = z.object({ campaignId: z.string().uuid() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "campaignId is required", service: "App" }, { status: 400 });
  const c = await getCampaign(p.data.campaignId);
  if (!c) return NextResponse.json({ error: "Campaign not found", service: "App" }, { status: 404 });
  const drafts = (await sql`select * from assets where campaign_id = ${c.id} and status = 'draft'`) as unknown as Asset[];
  const eligible = drafts.filter((a) => (a.unverified_claims ?? []).length === 0 && (a.checks as { ok: boolean }[]).every((x) => x.ok));
  for (const a of eligible) await approveWithLinks(a, c.source_url);
  return NextResponse.json({ approved: eligible.length, skipped: drafts.length - eligible.length });
}
