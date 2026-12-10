import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { getCampaign, getScores } from "@/lib/queries";
import { assetChannelsFor } from "@/lib/assets";
import { ContentBoard } from "@/components/content/ContentBoard";
import { EmptyState, buttonClasses } from "@/components/ui";
import Link from "next/link";
import type { Asset, EffortTier } from "@/types";

export const dynamic = "force-dynamic";

export default async function ContentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getCampaign(id);
  if (!c) notFound();
  const scores = await getScores(id);
  if (!scores.length) {
    return <EmptyState title="Plan the channels first" body="Content is written only for the channels in the selected tier." action={<Link href={`/campaigns/${id}/plan`} className={buttonClasses("primary")}>Go to Plan</Link>} />;
  }
  const assets = (await sql`select * from assets where campaign_id = ${id} order by created_at`) as unknown as Asset[];
  return <ContentBoard campaignId={id} assets={assets} plannedChannels={assetChannelsFor(scores, c.effort_tier as EffortTier)} />;
}
