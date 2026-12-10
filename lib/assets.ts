import { sql } from "./db";
import { COMPANY_MD } from "./context";
import { formatChecks, findUnverifiedNumbers, type CheckResult } from "./checks";
import { generateJSON } from "./ai/llm";
import { generateEmailPrompt, generateSocialPrompt, type GenerateInput } from "./prompts";
import { GenerateEmailSchema, GenerateSocialSchema, EMAIL_CHANNELS, SOCIAL_CHANNELS, type EmailAsset, type SocialAsset, type Analysis } from "./ai/schemas";
import type { AssetChannel, EffortTier, MediaItem, PlanChannel, Tier } from "@/types";

export const EFFORT_TIERS: Record<EffortTier, Tier[]> = {
  lean: ["primary"], standard: ["primary", "secondary"], aggressive: ["primary", "secondary", "experimental"],
};

/** Planner channel → generated asset channels (DECISIONS: substack and youtube_long are never generated). */
const PLAN_TO_ASSETS: Record<PlanChannel, AssetChannel[]> = {
  email: ["email_newsletter", "email_nurture_1", "email_nurture_2", "email_nurture_3", "email_sdr"],
  linkedin: ["linkedin"], x: ["x_thread"], seo_blog_aeo: ["seo_blog_aeo"], short_video: ["short_video"], paid_ads: ["paid_ads"],
  substack: [], youtube_long: [],
};

export function assetChannelsFor(scores: { channel: PlanChannel; tier: Tier }[], effort: EffortTier): AssetChannel[] {
  const tiers = EFFORT_TIERS[effort];
  return scores.filter((s) => tiers.includes(s.tier)).flatMap((s) => PLAN_TO_ASSETS[s.channel] ?? []);
}

const OG_TEMPLATE: Partial<Record<AssetChannel, string>> = { linkedin: "quote", x_thread: "quote", short_video: "cover", paid_ads: "ad" };

export function ogUrl(template: string, q: Record<string, string>) {
  // Stored relative so it survives a host change; absoluteUrl() adds the host where an outside service (Buffer) needs it.
  return `/api/og/${template}.png?${new URLSearchParams(q).toString()}`;
}

type Generated = EmailAsset | SocialAsset;

/** Model notes and machine fields that never reach a reader, so their numbers are not claims. */
export const NOT_PUBLISHED = new Set(["facts_used", "faq_schema", "url_placeholder", "format_notes", "why_this_channel", "history", "links", "pollinations"]);

/** All published text of an asset, for the number check. */
function allText(a: Record<string, unknown>): string {
  const parts: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") parts.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => { if (!NOT_PUBLISHED.has(k)) walk(x); });
  };
  walk(a);
  return parts.join("\n");
}

export interface AssetRow {
  channel: AssetChannel; title: string | null; hook: string | null; body: string | null; cta: string | null;
  subject_lines: { text: string; angle: string }[] | null; preview_text: string | null; caption: string | null;
  hashtags: string[] | null; alt_text: string | null; first_comment: string | null; best_time: string | null;
  media: MediaItem[]; meta: Record<string, unknown>; checks: CheckResult[]; unverified_claims: string[];
}

export function toRow(g: Generated, sourceText: string, existingMeta: Record<string, unknown> = {}): AssetRow {
  const a = g as Record<string, unknown> & { channel: AssetChannel };
  const str = (k: string) => (typeof a[k] === "string" && (a[k] as string).trim() ? (a[k] as string) : null);
  const bt = a.best_time as { when: string; reason: string } | undefined;
  const cta = a.cta as { text: string } | undefined;
  const isEmail = a.channel.startsWith("email_");

  const metaKeys = ["segment", "send_day", "secondary_link", "snippets", "why_this_channel", "format_notes", "facts_used", "image_prompt", "og_card",
    "title", "meta_description", "slug", "outline", "faq", "faq_schema", "script", "storyboard", "captions", "cover_text", "variants"];
  const meta: Record<string, unknown> = { ...existingMeta };
  for (const k of metaKeys) if (a[k] !== undefined && a[k] !== null) meta[k] = a[k];
  if (typeof meta.faq_schema === "string") { try { meta.faq_schema = JSON.parse(meta.faq_schema as string); } catch { /* keep string; check flags it */ } }

  const body = a.channel === "short_video" ? str("script") : a.channel === "paid_ads" ? null : str("body");
  const hook = str("hook");
  const title = a.channel === "seo_blog_aeo" ? str("title")
    : isEmail ? ((a.subject_lines as { text: string }[] | undefined)?.[0]?.text ?? null)
    : hook ? hook.slice(0, 90) : null;

  const media: MediaItem[] = [];
  const tpl = OG_TEMPLATE[a.channel];
  const card = a.og_card as { headline: string; subline: string } | undefined;
  const alt = str("alt_text");
  if (tpl) {
    const headline = card?.headline ?? (a.channel === "short_video" ? str("cover_text") : hook) ?? title ?? "SBL.so";
    const sub = card?.subline ?? "";
    const ogChannel = a.channel === "x_thread" ? "x" : a.channel;
    media.push({ type: "image", url: ogUrl(tpl, { headline: headline.slice(0, 140), sub: sub.slice(0, 160), channel: ogChannel }), alt: (alt ?? headline).slice(0, 125) });
  }

  const row: AssetRow = {
    channel: a.channel, title, hook, body, cta: cta?.text ?? null,
    subject_lines: (a.subject_lines as AssetRow["subject_lines"]) ?? null,
    preview_text: str("preview_text"), caption: str("caption"),
    hashtags: Array.isArray(a.hashtags) ? (a.hashtags as string[]).map((h) => (h.startsWith("#") ? h : `#${h}`)) : null,
    alt_text: alt, first_comment: str("first_comment"),
    best_time: bt ? `${bt.when} (${bt.reason})` : null,
    media, meta, checks: [], unverified_claims: [],
  };
  row.checks = formatChecks({ ...row, meta: row.meta });
  row.unverified_claims = findUnverifiedNumbers(allText(a), sourceText, COMPANY_MD);
  return row;
}

export async function insertAsset(campaignId: string, r: AssetRow) {
  const rows = await sql`insert into assets (campaign_id, channel, title, hook, body, cta, subject_lines, preview_text, caption, hashtags,
      alt_text, first_comment, best_time, media, meta, checks, unverified_claims)
    values (${campaignId}, ${r.channel}, ${r.title}, ${r.hook}, ${r.body}, ${r.cta}, ${JSON.stringify(r.subject_lines)}, ${r.preview_text},
      ${r.caption}, ${JSON.stringify(r.hashtags)}, ${r.alt_text}, ${r.first_comment}, ${r.best_time}, ${JSON.stringify(r.media)},
      ${JSON.stringify(r.meta)}, ${JSON.stringify(r.checks)}, ${JSON.stringify(r.unverified_claims)})
    returning id`;
  return rows[0].id as string;
}

/** One LLM call for the email group or the social group, restricted to `channels`. */
export async function generateGroup(group: "email" | "social", input: GenerateInput, feedback?: string) {
  const channels = input.channels.filter((c) => ((group === "email" ? EMAIL_CHANNELS : SOCIAL_CHANNELS) as readonly string[]).includes(c));
  if (!channels.length) return { assets: [] as Generated[], dropped: [] as { channel: string; reason: string }[], provider: null };
  const p = group === "email" ? generateEmailPrompt({ ...input, channels }) : generateSocialPrompt({ ...input, channels });
  const user = feedback ? `${p.user}\n\nEditor feedback on the previous version (apply it, keep every rule above):\n"""\n${feedback}\n"""` : p.user;
  if (group === "email") {
    const r = await generateJSON({ system: p.system, user, schema: GenerateEmailSchema, label: "generate-email" });
    return { assets: r.data.assets.filter((x) => channels.includes(x.channel)) as Generated[], dropped: r.data.dropped_channels, provider: r.provider };
  }
  const r = await generateJSON({ system: p.system, user, schema: GenerateSocialSchema, label: "generate-social" });
  return { assets: r.data.assets.filter((x) => channels.includes(x.channel)) as Generated[], dropped: r.data.dropped_channels, provider: r.provider };
}

export function generateInput(c: { analysis: unknown; source_text: string | null; source_url: string | null; persona: string | null; objective: string | null }, channels: AssetChannel[], personaLabel: string): GenerateInput {
  return {
    channels,
    analysis: c.analysis as Analysis,
    sourceText: c.source_text ?? "",
    persona: personaLabel,
    objective: c.objective ?? "trial sign-ups",
    destinationUrl: c.source_url ?? "https://sbl.so/",
    segment: "trial_users",
  };
}
