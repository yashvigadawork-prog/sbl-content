export type Origin = "live" | "sample";
export type OriginFilter = Origin | "all";
export type Tier = "primary" | "secondary" | "experimental";
export type EffortTier = "lean" | "standard" | "aggressive";

/** Channels the planner scores (DECISIONS.md). */
export type PlanChannel =
  | "email" | "linkedin" | "x" | "seo_blog_aeo" | "short_video" | "paid_ads" | "substack" | "youtube_long";
/** Channel keys used in analytics, links, history and costs. */
export type AnalyticsChannel = "email" | "linkedin" | "x" | "seo_blog_aeo" | "short_video" | "paid_ads";
/** Asset channel values allowed by the assets table. */
export type AssetChannel =
  | "email_newsletter" | "email_nurture_1" | "email_nurture_2" | "email_nurture_3" | "email_sdr"
  | "linkedin" | "x_thread" | "seo_blog_aeo" | "short_video" | "paid_ads";
/** Kept for the CONTRACT name. */
export type Channel = AnalyticsChannel;

export type AssetStatus = "draft" | "approved" | "rejected" | "scheduled" | "sent" | "published";
export type LeadSource = "form" | "comment" | "dm" | "email_reply";
export type LeadStage = "new" | "contacted" | "sql" | "customer" | "lost";

export const ASSET_TO_ANALYTICS: Record<AssetChannel, AnalyticsChannel> = {
  email_newsletter: "email", email_nurture_1: "email", email_nurture_2: "email", email_nurture_3: "email",
  email_sdr: "email", linkedin: "linkedin", x_thread: "x", seo_blog_aeo: "seo_blog_aeo",
  short_video: "short_video", paid_ads: "paid_ads",
};

export interface Campaign {
  id: string; title: string | null; source_url: string | null; source_text: string | null;
  source_kind: "original" | "inspired"; persona: string | null; objective: string | null;
  effort_tier: EffortTier; analysis: unknown; created_at: string;
}
export interface Idea {
  id: string; title: string; angle: string; why_now: string;
  sources: { title: string; url: string; source: string; date: string }[]; persona: string; created_at: string;
}
export interface ChannelScore {
  id: number; campaign_id: string; channel: PlanChannel;
  icp_fit: number; historic_roi: number; industry_gap: number; trend: number; competitor: number; cost: number;
  total: number; tier: Tier; reason: string;
}
export interface MediaItem { type: "image" | "video"; url: string; alt: string }
export interface Asset {
  id: string; campaign_id: string; channel: AssetChannel;
  title: string | null; hook: string | null; body: string | null; cta: string | null;
  subject_lines: { text: string; angle: string }[] | null; preview_text: string | null;
  caption: string | null; hashtags: string[] | null; alt_text: string | null; first_comment: string | null;
  best_time: string | null; media: MediaItem[]; meta: Record<string, unknown>;
  checks: unknown[]; unverified_claims: string[]; status: AssetStatus;
  scheduled_for: string | null; buffer_post_id: string | null; sent_at: string | null; created_at: string;
}
export interface Link {
  code: string; asset_id: string; campaign_id: string; channel: AnalyticsChannel;
  position: string; destination_url: string; utm: Record<string, string>; created_at: string;
}
export interface Click {
  id: number; code: string; channel: AnalyticsChannel; user_agent: string | null; referrer: string | null;
  origin: Origin; created_at: string;
}
export interface Lead {
  id: number; campaign_id: string | null; asset_id: string | null; code: string | null; channel: AnalyticsChannel | null;
  source_type: LeadSource; name: string | null; email: string | null; company: string | null; message: string | null;
  persona: string | null; icp_score: number | null; hubspot_contact_id: string | null; hubspot_deal_id: string | null;
  stage: LeadStage; origin: Origin; created_at: string;
}
export interface ChannelHistory {
  id: number; day: string; channel: AnalyticsChannel; posts: number; impressions: number; clicks: number;
  leads: number; sqls: number; customers: number; revenue_usd: number; origin: Origin;
}
export interface ChannelCost {
  channel: AnalyticsChannel; ads_usd: number; tools_usd: number; team_hours: number; hourly_rate_usd: number;
  source_note: string;
}
export interface Report { id: string; config: unknown; created_at: string }
