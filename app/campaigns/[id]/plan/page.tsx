import { Quote } from "lucide-react";
import { getCampaign, getScores } from "@/lib/queries";
import { getOriginFilter } from "@/lib/state";
import { Card, EmptyState } from "@/components/ui";
import { PlanBoard, type PlanScore } from "@/components/plan/PlanBoard";
import { RunPlan } from "@/components/plan/RunPlan";
import { AWARENESS_LABEL } from "@/lib/ui-options";
import type { EffortTier } from "@/types";

export const dynamic = "force-dynamic";

interface Analysis {
  summary?: string; awareness_stage?: string; content_type?: string; best_angle?: string; key_ideas?: string[];
  quotable_facts?: { fact: string; source_sentence: string }[];
  persona_fit?: { why?: string; pain_point_addressed?: string }; objection_it_answers?: string | null;
  gaps_or_risks?: string[];
  plan_meta?: Record<string, unknown>;
}

type NoData = PlanScore["noData"];
/** plan_meta may key noData by channel directly or under `noData`; read either. */
function noDataFor(meta: Record<string, unknown> | undefined, channel: string): NoData {
  const src = (meta?.noData as Record<string, NoData> | undefined)?.[channel] ?? (meta?.[channel] as NoData | undefined);
  return { historic_roi: !!src?.historic_roi, cost: !!src?.cost, trend: !!src?.trend };
}

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaign = (await getCampaign(id))!;
  const a = (campaign.analysis ?? null) as Analysis | null;
  const scores = await getScores(id);
  const liveOnly = (await getOriginFilter()) === "live";

  if (!a) {
    return <RunPlan campaignId={id} needsAnalysis />;
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-6">
        <Card className="p-6">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {a.awareness_stage && (
              <span className="inline-flex h-7 items-center rounded-md bg-ink px-2.5 text-[13.5px] font-medium text-on-ink" title="Awareness stage (icp.md)">
                {AWARENESS_LABEL[a.awareness_stage] ?? a.awareness_stage}
              </span>
            )}
            {a.content_type && <span className="inline-flex h-7 items-center rounded-md bg-sunken px-2.5 text-[13.5px] text-ink-2">{a.content_type.replace("_", " ")}</span>}
          </div>
          <p className="text-[18px] leading-relaxed text-ink text-pretty max-w-[65ch]">{a.summary}</p>
          {a.best_angle && <p className="mt-4 text-[15px] text-ink-2 max-w-[65ch]"><span className="font-semibold text-ink">Best angle: </span>{a.best_angle}</p>}
          {a.objection_it_answers && <p className="mt-2 text-[15px] text-ink-2 max-w-[65ch]"><span className="font-semibold text-ink">Objection it answers: </span>{a.objection_it_answers}</p>}
          {a.gaps_or_risks && a.gaps_or_risks.length > 0 && (
            <p className="mt-2 text-[14px] text-ink-3 max-w-[65ch]">Risks in the source: {a.gaps_or_risks.join(" · ")}</p>
          )}
        </Card>
        <Card className="p-6">
          <h2 className="text-[16px] font-semibold text-ink">Quotable facts</h2>
          <p className="text-[13.5px] text-ink-3 mt-0.5 mb-4">Each one is checked against the source; its exact sentence is shown.</p>
          {a.quotable_facts && a.quotable_facts.length > 0 ? (
            <ul className="flex flex-col gap-4">
              {a.quotable_facts.slice(0, 4).map((f, i) => (
                <li key={i}>
                  <p className="text-[15.5px] font-medium text-ink">{f.fact}</p>
                  <p className="mt-1 flex gap-2 text-[14px] text-ink-3 italic"><Quote className="size-3.5 shrink-0 mt-1" aria-hidden />{f.source_sentence}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14.5px] text-ink-2">The source has no verifiable numbers, so none were extracted. Nothing was invented.</p>
          )}
        </Card>
      </section>

      {scores.length === 0 ? (
        <RunPlan campaignId={id} />
      ) : (
        <>
        {liveOnly && (
          <p className="text-[13.5px] text-ink-2">Live view: channel history is sample-only, so historic ROI shows no live data. Totals and tiers were scored when the plan ran, with the history present then; switch to All to see it.</p>
        )}
        <PlanBoard
          campaignId={id}
          initialEffort={campaign.effort_tier as EffortTier}
          scores={scores.map((s) => ({
            channel: s.channel, icp_fit: s.icp_fit, historic_roi: s.historic_roi, industry_gap: s.industry_gap, trend: s.trend,
            competitor: s.competitor, cost: s.cost, total: s.total, tier: s.tier, reason: s.reason,
            noData: { ...noDataFor(a.plan_meta, s.channel), ...(liveOnly ? { historic_roi: true } : {}) },
          }))}
        />
        </>
      )}
      {scores.length === 0 && !a && <EmptyState title="No plan yet" />}
    </div>
  );
}
