import { PageHeader } from "@/components/PageHeader";
import { LeadsBoard, type LeadRow } from "@/components/leads/LeadsBoard";
import { SampleDataControl } from "@/components/leads/SampleDataControl";
import { sql } from "@/lib/db";
import { getOriginFilter, getState, originsFor } from "@/lib/state";
import { dealUrl, stageLabels } from "@/lib/hubspot";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const origins = originsFor(await getOriginFilter());
  const [rows, labels, dealStages, portal, sample] = await Promise.all([
    sql`select l.*, c.title as campaign_title from leads l left join campaigns c on c.id = l.campaign_id
        where l.origin = any(${origins}) order by l.created_at desc limit 500`,
    // Real stage labels from HubSpot (cached after the first call); ids are shown if HubSpot can't be reached.
    stageLabels().then((value) => ({ value })).catch(() => null),
    getState<Record<string, string>>("hubspot_deal_stages"),
    getState<{ portalId: number }>("hubspot_portal"),
    getState<{ campaignId: string }>("sample_campaign"),
  ]);
  const leads: LeadRow[] = rows.map((r) => {
    const deal = r.hubspot_deal_id as string | null;
    // A new deal starts in appointmentscheduled until the next stage refresh says otherwise.
    const hsStage = deal ? (dealStages?.value[deal] ?? "appointmentscheduled") : null;
    return {
      ...(r as unknown as LeadRow),
      created_at: (r.created_at as Date).toISOString(),
      hubspot_label: hsStage ? (labels?.value[hsStage] ?? hsStage) : null,
      deal_url: deal && portal ? dealUrl(portal.value.portalId, deal) : null,
    };
  });
  return (
    <>
      <PageHeader
        title="Leads"
        description="Every lead by source type. Live leads go to HubSpot as a contact and a deal; sample leads never do."
        action={<SampleDataControl loaded={!!sample} />}
      />
      <LeadsBoard leads={leads} />
    </>
  );
}
