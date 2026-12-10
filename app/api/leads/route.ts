import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { getCampaign } from "@/lib/queries";
import { pushLeadToHubSpot, scoreLead } from "@/lib/leads";
import type { Lead } from "@/types";

export const maxDuration = 60;

const Body = z.object({
  campaignId: z.string().uuid(),
  code: z.string().max(20).optional(),
  name: z.string().trim().min(1, "Please add your name").max(120),
  email: z.string().trim().toLowerCase().email("Please use a valid email"),
  company: z.string().trim().max(160).optional(),
  message: z.string().trim().max(1000).optional(),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});

/** Public lead form → leads (source_type 'form', origin 'live') → persona + ICP score → HubSpot contact + deal. */
export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Invalid form", service: "Form" }, { status: 400 });
  const b = p.data;
  const c = await getCampaign(b.campaignId);
  if (!c) return NextResponse.json({ error: "This form's campaign no longer exists", service: "Form" }, { status: 404 });

  // The tracking code ties the lead to the asset and channel that brought it in.
  const [link] = b.code ? await sql`select asset_id, channel from links where code = ${b.code} and campaign_id = ${c.id}` : [];
  const [row] = await sql`insert into leads (campaign_id, asset_id, code, channel, source_type, name, email, company, message, origin)
    values (${c.id}, ${link?.asset_id ?? null}, ${link ? b.code : null}, ${link?.channel ?? null}, 'form', ${b.name}, ${b.email}, ${b.company ?? null}, ${b.message ?? null}, 'live')
    returning *`;
  let lead = row as unknown as Lead;

  const result: { ok: true; leadId: number; persona?: string; icp_score?: number; scoreError?: string; hubspot?: { contactId: string; dealId: string }; hubspotError?: string } = { ok: true, leadId: lead.id };
  try {
    const s = await scoreLead({ ...b, campaignPersona: c.persona });
    await sql`update leads set persona = ${s.persona}, icp_score = ${s.icp_score} where id = ${lead.id}`;
    lead = { ...lead, persona: s.persona, icp_score: s.icp_score };
    Object.assign(result, { persona: s.persona, icp_score: s.icp_score });
  } catch (e) {
    result.scoreError = e instanceof Error ? e.message : String(e);
  }
  try {
    result.hubspot = await pushLeadToHubSpot(lead, c.title);
  } catch (e) {
    result.hubspotError = e instanceof Error ? e.message : String(e);
  }
  return NextResponse.json(result);
}
