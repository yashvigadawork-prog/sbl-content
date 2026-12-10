import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { pushLeadToHubSpot, syncHubSpotStages } from "@/lib/leads";
import { setState } from "@/lib/state";
import type { Lead } from "@/types";

export const maxDuration = 60;

/** {leadId}: retry sending one live lead to HubSpot. {}: pull every live deal's stage. */
export async function POST(req: Request) {
  const p = z.object({ leadId: z.coerce.number().int().optional() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Invalid request", service: "App" }, { status: 400 });
  try {
    if (p.data.leadId) {
      const [lead] = (await sql`select * from leads where id = ${p.data.leadId}`) as unknown as Lead[];
      if (!lead) return NextResponse.json({ error: "Lead not found", service: "App" }, { status: 404 });
      if (lead.hubspot_deal_id) return NextResponse.json({ ok: true, already: true });
      const [c] = lead.campaign_id ? await sql`select title from campaigns where id = ${lead.campaign_id}` : [];
      return NextResponse.json({ ok: true, ...(await pushLeadToHubSpot(lead, (c?.title as string) ?? null)) });
    }
    const r = await syncHubSpotStages();
    await setState("last_sync", { hubspot: r });
    return NextResponse.json({ ok: r.errors.length === 0, ...r });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), service: "HubSpot" }, { status: 502 });
  }
}
