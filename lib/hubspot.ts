/** HubSpot CRM v3 (INTEGRATIONS §2). Auth is a Service Key sent as a Bearer token. Live leads only: never call this for sample rows. */
import { getState, setState } from "./state";
import type { LeadStage } from "@/types";

export class HubSpotError extends Error {}

async function hs<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  if (!process.env.HUBSPOT_TOKEN) throw new HubSpotError("HUBSPOT_TOKEN is not set on this server");
  const res = await fetch(`https://api.hubapi.com${path}`, {
    method: init?.method ?? "GET", cache: "no-store",
    headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const j = (await res.json().catch(() => ({}))) as T & { message?: string; errors?: { message: string }[] };
  // Validation errors carry a readable message per field; prefer it over the JSON-ish summary.
  if (!res.ok) throw new HubSpotError(`HubSpot ${res.status}: ${j.errors?.[0]?.message ?? j.message ?? res.statusText}`);
  return j;
}

export async function upsertContact(p: { email: string; firstname?: string; lastname?: string; company?: string }): Promise<string> {
  const found = await hs<{ results: { id: string }[] }>("/crm/v3/objects/contacts/search", {
    method: "POST",
    body: { filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: p.email }] }], properties: ["email"] },
  });
  const props = Object.fromEntries(Object.entries(p).filter(([, v]) => v));
  if (found.results[0]) {
    await hs(`/crm/v3/objects/contacts/${found.results[0].id}`, { method: "PATCH", body: { properties: props } });
    return found.results[0].id;
  }
  const c = await hs<{ id: string }>("/crm/v3/objects/contacts", { method: "POST", body: { properties: { ...props, lifecyclestage: "lead" } } });
  return c.id;
}

export async function createDeal(p: { contactId: string; dealname: string; description: string }): Promise<string> {
  const d = await hs<{ id: string }>("/crm/v3/objects/deals", {
    method: "POST",
    body: {
      properties: { dealname: p.dealname, pipeline: "default", dealstage: "appointmentscheduled", description: p.description },
      associations: [{ to: { id: p.contactId }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 3 }] }],
    },
  });
  return d.id;
}

export async function dealStage(dealId: string): Promise<string> {
  const d = await hs<{ properties: { dealstage: string } }>(`/crm/v3/objects/deals/${dealId}?properties=dealstage,amount`);
  return d.properties.dealstage;
}

/** Real stage labels from the account, cached (INTEGRATIONS §2). */
export async function stageLabels(): Promise<Record<string, string>> {
  const cached = await getState<Record<string, string>>("hubspot_stages");
  if (cached) return cached.value;
  const p = await hs<{ results: { id: string; stages: { id: string; label: string }[] }[] }>("/crm/v3/pipelines/deals");
  const labels = Object.fromEntries(p.results.flatMap((x) => x.stages.map((s) => [s.id, s.label])));
  await setState("hubspot_stages", labels);
  return labels;
}

export async function portalId(): Promise<number | null> {
  const cached = await getState<{ portalId: number }>("hubspot_portal");
  if (cached) return cached.value.portalId;
  const j = await hs<{ portalId: number }>("/account-info/v3/details");
  await setState("hubspot_portal", { portalId: j.portalId });
  return j.portalId;
}

export const dealUrl = (portal: number, dealId: string) => `https://app.hubspot.com/contacts/${portal}/record/0-3/${dealId}`;

/** appointmentscheduled = Lead; qualifiedtobuy and later = SQL; closedwon = Customer (INTEGRATIONS §2). */
export function toFunnelStage(hsStage: string): LeadStage {
  if (hsStage === "closedwon") return "customer";
  if (hsStage === "closedlost") return "lost";
  if (hsStage === "appointmentscheduled") return "new";
  return "sql";
}
