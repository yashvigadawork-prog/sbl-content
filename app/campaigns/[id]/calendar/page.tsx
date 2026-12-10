import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { getCampaign } from "@/lib/queries";
import { CalendarBoard } from "@/components/calendar/CalendarBoard";
import type { Asset } from "@/types";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await getCampaign(id))) notFound();
  const assets = (await sql`select * from assets where campaign_id = ${id} and status in ('approved','scheduled','sent','published') order by scheduled_for nulls last, created_at`) as unknown as Asset[];
  // Only inboxes that exist in env are offered; the addresses themselves never leave the server.
  const recipients = ([
    ["self", "GMAIL_USER", "Our inbox (sender)"],
    ["test", "TEST_EMAIL_TO", "Test inbox"],
    ["stakeholder", "STAKEHOLDER_EMAIL_TO", "Stakeholder inbox"],
  ] as const).filter(([, env]) => process.env[env]).map(([key, , label]) => ({ key, label }));
  return <CalendarBoard campaignId={id} assets={assets} recipients={recipients} />;
}
