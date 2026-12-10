/** Which slides a config produces, in order. The on-screen deck, print and .pptx all read this list. */
import type { Section } from "./config";
import type { ReportData } from "./data";
import type { Origin } from "@/types";

export type SlideKey = "title" | "summary" | "channels" | "links" | "leads" | "cost" | "learned" | "next";
export const SLIDE_SECTION: Record<Exclude<SlideKey, "title">, Section> = {
  summary: "summary", channels: "channels", links: "channels", leads: "leads", cost: "cost", learned: "learned", next: "next",
};

export function slideList(d: Pick<ReportData, "config">): SlideKey[] {
  const on = (s: Section) => d.config.sections.includes(s);
  const out: SlideKey[] = ["title"];
  if (on("summary")) out.push("summary");
  if (on("channels")) out.push("channels");
  // The marketing team also gets the per-link detail; Shubham gets the channel view only.
  if (on("channels") && d.config.audience === "team") out.push("links");
  if (on("leads")) out.push("leads");
  if (on("cost")) out.push("cost");
  if (on("learned")) out.push("learned");
  if (on("next")) out.push("next");
  return out;
}

/** Slides are always light (projector, print, PowerPoint), so they use the light-mode tokens as literals. */
export const INK = { ink: "16171B", ink2: "45464D", ink3: "8A8B91", line: "E6E6E9", surface2: "F6F6F7", ok: "0F7A4A", danger: "C0262D", sample: "8A4B06" };
export const CH_HEX: Record<string, string> = {
  email: "4F46E5", linkedin: "0A66C2", x: "16171B", seo_blog_aeo: "0F8A7E", short_video: "E11D48", paid_ads: "D97706",
};

export const originLabel = (o: Origin[]) => (o.length === 2 ? "Live + sample data" : o[0] === "live" ? "Live data" : "Sample data");

const fmtDay = (s: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${s}T12:00:00Z`));
export const rangeLabel = (c: { from: string; to: string }) => `${fmtDay(c.from)} – ${fmtDay(c.to)}`;

export const TITLES: Record<SlideKey, (d: ReportData) => string> = {
  title: () => "Distribution report",
  summary: (d) => (d.config.audience === "shubham" ? "What distribution produced" : "The period in four numbers"),
  channels: () => "Channel performance",
  links: () => "Top tracking links",
  leads: () => "Leads and pipeline",
  cost: () => "Cost-benefit per channel",
  learned: () => "What we learned",
  next: () => "Next steps",
};

export const subtitle = (d: ReportData) =>
  d.config.audience === "shubham" ? "What our content distribution produced, and what it cost." : "Channel-by-channel results, and what to test next.";
