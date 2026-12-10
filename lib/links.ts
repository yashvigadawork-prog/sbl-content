import { randomBytes } from "crypto";
import { sql } from "./db";
import type { AnalyticsChannel } from "@/types";

export type LinkPosition = "main_cta" | "inline_1" | "ps";

export function baseUrl() {
  // Falls back to the production domain Vercel provides, so a missing NEXT_PUBLIC_BASE_URL never yields localhost links.
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null;
  return (process.env.NEXT_PUBLIC_BASE_URL || vercel || "http://localhost:3000").replace(/\/$/, "");
}

/** 7-char url-safe code; codes are the primary key so collisions just fail the insert. */
function newCode() {
  return randomBytes(6).toString("base64url").slice(0, 7);
}

export async function createLink(input: {
  assetId: string;
  campaignId: string;
  channel: AnalyticsChannel;
  position: LinkPosition;
  destinationUrl: string;
}): Promise<{ code: string; url: string }> {
  const code = newCode();
  const utm = {
    utm_source: input.channel,
    utm_medium: input.channel === "email" ? "email" : "social",
    utm_campaign: input.campaignId,
    utm_content: `${input.position}-${code}`,
  };
  await sql`insert into links (code, asset_id, campaign_id, channel, position, destination_url, utm)
    values (${code}, ${input.assetId}, ${input.campaignId}, ${input.channel}, ${input.position}, ${input.destinationUrl}, ${JSON.stringify(utm)})`;
  return { code, url: `${baseUrl()}/r/${code}` };
}

/** Media URLs are stored as paths; outside services need the public host. */
export const absoluteUrl = (u: string) => (u.startsWith("/") ? `${baseUrl()}${u}` : u);
