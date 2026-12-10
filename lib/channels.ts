import type { AnalyticsChannel, AssetChannel, PlanChannel } from "@/types";
import { ASSET_TO_ANALYTICS } from "@/types";

export type ChannelKey = PlanChannel;

/** Colour token suffix per channel: one hue per channel, everywhere (DESIGN_SPEC §3). */
const TOKEN: Record<PlanChannel, string> = {
  email: "email", linkedin: "linkedin", x: "x", seo_blog_aeo: "seo", short_video: "video",
  paid_ads: "ads", substack: "other", youtube_long: "other",
};

export const CHANNEL_LABEL: Record<PlanChannel, string> = {
  email: "Email", linkedin: "LinkedIn", x: "X", seo_blog_aeo: "SEO blog + AEO", short_video: "Short video",
  paid_ads: "Paid ads", substack: "Substack", youtube_long: "YouTube (long)",
};

export const ASSET_LABEL: Record<AssetChannel, string> = {
  email_newsletter: "Newsletter", email_nurture_1: "Nurture · day 1", email_nurture_2: "Nurture · day 3",
  email_nurture_3: "Nurture · day 5", email_sdr: "SDR snippets", linkedin: "LinkedIn post", x_thread: "X thread",
  seo_blog_aeo: "SEO blog + AEO", short_video: "Short video", paid_ads: "Paid ads",
};

export const ANALYTICS_CHANNELS: AnalyticsChannel[] = ["email", "linkedin", "x", "seo_blog_aeo", "short_video", "paid_ads"];
export const PLAN_CHANNELS: PlanChannel[] = [...ANALYTICS_CHANNELS, "substack", "youtube_long"];

export function channelColor(ch: PlanChannel | AssetChannel) {
  const key = (ch in ASSET_TO_ANALYTICS ? ASSET_TO_ANALYTICS[ch as AssetChannel] : ch) as PlanChannel;
  const t = TOKEN[key] ?? "other";
  return { color: `var(--ch-${t})`, text: `var(--ch-${t}-text)` };
}
