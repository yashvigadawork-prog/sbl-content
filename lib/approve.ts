import { sql } from "./db";
import { createLink } from "./links";
import { ASSET_TO_ANALYTICS, type Asset, type AssetChannel } from "@/types";

/** Approval creates the tracking links and swaps them into the text (ACCEPTANCE Stage 3). */
export async function approveWithLinks(a: Asset, sourceUrl: string | null) {
  const channel = ASSET_TO_ANALYTICS[a.channel as AssetChannel];
  const dest = sourceUrl ?? "https://sbl.so/";
  const main = await createLink({ assetId: a.id, campaignId: a.campaign_id, channel, position: "main_cta", destinationUrl: dest });
  const swap = (s: string | null, ph: string, url: string) => (s ? s.split(ph).join(url) : s);
  let body = swap(a.body, "[[MAIN_CTA]]", main.url);
  let first = swap(a.first_comment, "[[MAIN_CTA]]", main.url);
  let caption = swap(a.caption, "[[MAIN_CTA]]", main.url);
  const meta = { ...a.meta, links: { main_cta: main.url } as Record<string, string> };
  const hasPs = [a.body, a.first_comment].some((s) => s?.includes("[[PS_LINK]]"));
  if (hasPs) {
    const ps = await createLink({ assetId: a.id, campaignId: a.campaign_id, channel, position: "ps", destinationUrl: "https://sbl.so/case-study/" });
    body = swap(body, "[[PS_LINK]]", ps.url);
    first = swap(first, "[[PS_LINK]]", ps.url);
    meta.links.ps = ps.url;
  }
  // Make sure the link is somewhere the platform shows it, even if the model left the placeholder out.
  const present = [body, first, caption].some((s) => s?.includes(main.url));
  if (!present) {
    if (a.channel === "linkedin") first = `${first ? `${first}\n` : ""}${main.url}`;
    else if (a.channel === "x_thread" && body) body = `${body}\n${main.url}`;
    else if (a.channel === "short_video" || a.channel === "paid_ads") caption = `${caption ? `${caption}\n` : ""}${main.url}`;
    else if (body) body = `${body}\n\n${main.url}`;
  }
  await sql`update assets set status = 'approved', body = ${body}, first_comment = ${first}, caption = ${caption}, meta = ${JSON.stringify(meta)} where id = ${a.id}`;
  return meta.links;
}
