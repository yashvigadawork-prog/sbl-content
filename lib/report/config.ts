/** Report builder inputs (PROMPT Stage 6): audience, date range, campaign, origin, section toggles. Shared by server and client. */
import type { OriginFilter } from "@/types";

export const SECTIONS = ["summary", "channels", "leads", "cost", "learned", "next"] as const;
export type Section = (typeof SECTIONS)[number];
export const SECTION_LABEL: Record<Section, string> = {
  summary: "Summary", channels: "Channel performance", leads: "Leads & pipeline", cost: "Cost-benefit", learned: "What we learned", next: "Next steps",
};
export type Audience = "shubham" | "team";
export const AUDIENCE_LABEL: Record<Audience, string> = { shubham: "Shubham (founder)", team: "Marketing team" };

export type ReportConfig = { audience: Audience; from: string; to: string; campaignId: string | null; origin: OriginFilter; sections: Section[] };

const day = (d: Date) => d.toISOString().slice(0, 10);
const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Reads URL params (or a JSON body); anything missing or malformed falls back to a default. */
export function parseConfig(p: Record<string, string | string[] | undefined>, fallbackOrigin: OriginFilter): ReportConfig {
  const one = (k: string) => (Array.isArray(p[k]) ? p[k]![0] : (p[k] as string | undefined));
  const today = new Date();
  let from = isDay(one("from")) ? one("from")! : day(new Date(today.getTime() - 89 * 864e5));
  let to = isDay(one("to")) ? one("to")! : day(today);
  if (from > to) [from, to] = [to, from];
  const origin = one("origin");
  const sec = one("sections");
  const campaign = one("campaign");
  return {
    audience: one("audience") === "team" ? "team" : "shubham",
    from, to,
    campaignId: campaign && /^[0-9a-f-]{36}$/i.test(campaign) ? campaign : null,
    origin: origin === "live" || origin === "sample" || origin === "all" ? origin : fallbackOrigin,
    sections: sec === undefined ? [...SECTIONS] : SECTIONS.filter((s) => sec.split(",").includes(s)),
  };
}

export function configToParams(c: ReportConfig) {
  const q = new URLSearchParams({ audience: c.audience, from: c.from, to: c.to, origin: c.origin, sections: c.sections.join(",") });
  if (c.campaignId) q.set("campaign", c.campaignId);
  return q;
}
