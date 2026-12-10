import { z } from "zod";
import { sql } from "./db";
import { ICP_MD } from "./context";
import { generateJSON } from "./ai/llm";
import { PERSONAS, personaLabel } from "./personas";
import { createDeal, dealStage, toFunnelStage, upsertContact } from "./hubspot";
import { getState, setState } from "./state";
import type { Lead } from "@/types";

const ScoreSchema = z.object({
  persona: z.enum(["A", "B", "C", "D", "E"]),
  icp_score: z.number().int().min(0).max(100),
  reason: z.string().max(240),
});

/** Our own prompt (prompts.md has none for leads): persona + ICP score from icp.md only. */
export async function scoreLead(l: { name?: string | null; email: string; company?: string | null; message?: string | null; campaignPersona?: string | null }) {
  const { data } = await generateJSON({
    label: "lead-score",
    temperature: 0.2,
    schema: ScoreSchema,
    system: `You qualify inbound leads for SBL.so using only this ICP document.\n\n${ICP_MD}\n\nPersonas: ${Object.entries(PERSONAS).map(([k, v]) => `${k} = ${v}`).join("; ")}.\nReturn JSON only: {"persona":"A|B|C|D|E","icp_score":0-100,"reason":"one sentence citing what in the lead matched icp.md"}. Score low when the lead gives little information; do not guess company size or revenue.`,
    user: JSON.stringify({ name: l.name, email_domain: l.email.split("@")[1], company: l.company, message: l.message, campaign_target_persona: l.campaignPersona }),
  });
  return data;
}

/** Contact + associated deal (INTEGRATIONS §2). Refuses sample rows outright. */
export async function pushLeadToHubSpot(lead: Lead, campaignTitle: string | null) {
  if (lead.origin !== "live") throw new Error("Sample leads are never sent to HubSpot");
  if (!lead.email) throw new Error("A lead needs an email to go to HubSpot");
  const [firstname, ...rest] = (lead.name ?? "").trim().split(/\s+/);
  const contactId = await upsertContact({ email: lead.email, firstname: firstname || undefined, lastname: rest.join(" ") || undefined, company: lead.company ?? undefined });
  const channel = lead.channel ?? "direct";
  const dealId = await createDeal({
    contactId,
    dealname: `SBL.so | ${channel} | ${lead.name || lead.email}`,
    description: `Source: ${lead.source_type} via ${channel}. Campaign: ${campaignTitle ?? "none"}. Persona: ${lead.persona ? personaLabel(lead.persona) : "unscored"}. ICP score: ${lead.icp_score ?? "n/a"}.`,
  });
  await sql`update leads set hubspot_contact_id = ${contactId}, hubspot_deal_id = ${dealId} where id = ${lead.id}`;
  return { contactId, dealId };
}

/** Pulls each live deal's stage; stores the funnel stage on the lead and the raw HubSpot stage id for its label. */
export async function syncHubSpotStages() {
  const rows = (await sql`select id, hubspot_deal_id from leads where origin = 'live' and hubspot_deal_id is not null`) as { id: number; hubspot_deal_id: string }[];
  const stages = (await getState<Record<string, string>>("hubspot_deal_stages"))?.value ?? {};
  const errors: string[] = [];
  for (const r of rows) {
    try {
      const s = await dealStage(r.hubspot_deal_id);
      stages[r.hubspot_deal_id] = s;
      await sql`update leads set stage = ${toFunnelStage(s)} where id = ${r.id}`;
    } catch (e) {
      errors.push(`deal ${r.hubspot_deal_id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await setState("hubspot_deal_stages", stages);
  return { synced: rows.length - errors.length, errors };
}

export type LiveLeadResult = { ok: true; leadId: number; persona?: string; icp_score?: number; scoreError?: string; hubspot?: { contactId: string; dealId: string }; hubspotError?: string };

/** Shared by the lead form and email-reply ingest: insert a live lead → persona + ICP score → HubSpot. Each failure is reported, never hidden. */
export async function createLiveLead(l: {
  campaign: { id: string; title: string | null; persona: string | null }; code: string | null; assetId: string | null; channel: string | null;
  source: "form" | "email_reply"; name: string | null; email: string; company?: string | null; message?: string | null; createdAt?: string;
}): Promise<LiveLeadResult> {
  const [row] = await sql`insert into leads (campaign_id, asset_id, code, channel, source_type, name, email, company, message, origin, created_at)
    values (${l.campaign.id}, ${l.assetId}, ${l.code}, ${l.channel}, ${l.source}, ${l.name}, ${l.email}, ${l.company ?? null}, ${l.message ?? null}, 'live', ${l.createdAt ?? new Date().toISOString()})
    returning *`;
  let lead = row as unknown as Lead;
  const result: LiveLeadResult = { ok: true, leadId: lead.id };
  try {
    const s = await scoreLead({ name: l.name, email: l.email, company: l.company, message: l.message, campaignPersona: l.campaign.persona });
    await sql`update leads set persona = ${s.persona}, icp_score = ${s.icp_score} where id = ${lead.id}`;
    lead = { ...lead, persona: s.persona, icp_score: s.icp_score };
    Object.assign(result, { persona: s.persona, icp_score: s.icp_score });
  } catch (e) {
    result.scoreError = e instanceof Error ? e.message : String(e);
  }
  try {
    result.hubspot = await pushLeadToHubSpot(lead, l.campaign.title);
  } catch (e) {
    result.hubspotError = e instanceof Error ? e.message : String(e);
  }
  return result;
}
