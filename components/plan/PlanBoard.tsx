"use client";
import { useState } from "react";
import Link from "next/link";
import { LayoutGroup, motion } from "motion/react";
import { buttonClasses, Card, Segmented, ScoreBar, TierChip, ChannelLabel, Badge } from "@/components/ui";
import { CountUp } from "@/components/CountUp";
import { channelColor } from "@/lib/channels";
import { EFFORT_OPTIONS } from "@/lib/ui-options";
import { postJSON } from "@/lib/api-client";
import { base } from "@/lib/motion";
import type { EffortTier, PlanChannel, Tier } from "@/types";

export interface PlanScore {
  channel: PlanChannel; icp_fit: number; historic_roi: number; industry_gap: number; trend: number; competitor: number;
  cost: number; total: number; tier: Tier; reason: string;
  noData: { historic_roi: boolean; cost: boolean; trend: boolean };
}

const TIERS: Tier[] = ["primary", "secondary", "experimental"];
const EFFORT_TIERS: Record<EffortTier, Tier[]> = {
  lean: ["primary"], standard: ["primary", "secondary"], aggressive: ["primary", "secondary", "experimental"],
};
const NOT_GENERATED: PlanChannel[] = ["substack", "youtube_long"];
const TOTAL_FORMULA = "total = 0.25 × ICP fit + 0.20 × historic ROI + 0.15 × industry gap + 0.15 × trend + 0.10 × competitor + 0.15 × cost";

const FACTORS: { key: keyof Pick<PlanScore, "icp_fit" | "historic_roi" | "industry_gap" | "trend" | "competitor" | "cost">; label: string; explain: string; sample?: boolean }[] = [
  { key: "icp_fit", label: "ICP fit", explain: "ICP fit (weight 0.25): how well this channel reaches the persona. AI judgement grounded in icp.md." },
  { key: "historic_roi", label: "Historic ROI", explain: "Historic ROI (weight 0.20): (revenue − cost) ÷ cost over 90 days of channel history, scaled across channels. Sample data.", sample: true },
  { key: "industry_gap", label: "Industry gap", explain: "Industry gap (weight 0.15): how under-covered this topic is in the industry and among competitors, compared with demand. AI judgement." },
  { key: "trend", label: "Trend", explain: "Trend (weight 0.15): live conversation on this topic right now, from Hacker News and competitor feeds, adjusted by AI per channel." },
  { key: "competitor", label: "Competitor", explain: "Competitor activity (weight 0.10): how much named competitors use this channel for this kind of content. High = proven but crowded." },
  { key: "cost", label: "Cost", explain: "Cost (weight 0.15): monthly cost estimate, cheaper scores higher. Benchmark estimate, sample data.", sample: true },
];

export function PlanBoard({ campaignId, initialEffort, scores }: { campaignId: string; initialEffort: EffortTier; scores: PlanScore[] }) {
  const [effort, setEffort] = useState<EffortTier>(initialEffort);
  const [saveError, setSaveError] = useState<string | null>(null);
  const included = EFFORT_TIERS[effort];
  const sorted = [...scores].sort((a, b) => b.total - a.total);
  const inPlan = sorted.filter((s) => included.includes(s.tier));
  const held = sorted.filter((s) => !included.includes(s.tier));
  const generated = inPlan.filter((s) => !NOT_GENERATED.includes(s.channel));

  async function changeEffort(v: EffortTier) {
    setEffort(v);
    setSaveError(null);
    try {
      await postJSON(`/api/campaigns/${campaignId}`, { effort_tier: v }, "PATCH");
    } catch (e) {
      setSaveError((e as Error).message);
    }
  }

  return (
    <LayoutGroup>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="text-[22px] font-semibold text-ink">Channel plan</h2>
          <p className="text-[14.5px] text-ink-2 mt-0.5" title={TOTAL_FORMULA}>
            Ranked by total score: top 3 primary, next 3 secondary, last 2 experimental. Email never drops below secondary. Hover any bar for its factor.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Segmented<EffortTier> label="Effort level" value={effort} onChange={changeEffort} options={EFFORT_OPTIONS.map((o) => ({ ...o }))} />
          <span className="text-[13px] text-ink-3">{EFFORT_OPTIONS.find((o) => o.value === effort)?.hint} · {generated.length} channel{generated.length === 1 ? "" : "s"} will be written</span>
          {saveError && <span className="text-[13px] text-danger">Couldn&apos;t save effort level: {saveError}</span>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {TIERS.map((tier) => {
          const active = included.includes(tier);
          const cards = inPlan.filter((s) => s.tier === tier);
          return (
            <section key={tier} aria-label={`${tier} channels`} className="flex flex-col gap-3">
              <div className="flex items-center justify-between h-8">
                <TierChip tier={tier} />
                <span className="text-[13.5px] text-ink-3">{active ? `${cards.length} in plan` : "Not in this effort level"}</span>
              </div>
              {cards.map((s, i) => <ChannelCard key={s.channel} s={s} index={i} />)}
              {!active && (
                <motion.div layout transition={base} className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-[14px] text-ink-3">
                  Switch effort to {tier === "secondary" ? "Standard" : "Aggressive"} to include these channels.
                </motion.div>
              )}
            </section>
          );
        })}
      </div>

      {held.length > 0 && (
        <div className="mt-8">
          <h3 className="text-[15px] font-semibold text-ink-2 mb-3">Held back at this effort level</h3>
          <div className="flex flex-wrap gap-2.5">
            {held.map((s) => (
              <motion.div key={s.channel} layoutId={`ch-${s.channel}`} transition={base}
                className="inline-flex items-center gap-3 h-11 pl-3 pr-2 rounded-xl border border-line bg-surface-2 opacity-80" title={s.reason}>
                <ChannelLabel channel={s.channel} className="text-[14.5px]" />
                <span className="text-[14px] font-semibold tnum text-ink-2">{s.total}</span>
                <TierChip tier={s.tier} />
              </motion.div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <Link href={`/campaigns/${campaignId}/content`} aria-disabled={generated.length === 0} className={buttonClasses("primary", "lg")}>
          Write {generated.length} channel{generated.length === 1 ? "" : "s"}
        </Link>
        <p className="text-[14px] text-ink-3 max-w-[60ch]">Writing takes 2 AI calls: emails first, then social, SEO, video and ads. Substack and long-form YouTube are scored and recommended, but not generated in this version.</p>
      </div>
    </LayoutGroup>
  );
}

function ChannelCard({ s, index }: { s: PlanScore; index: number }) {
  const color = channelColor(s.channel).color;
  return (
    <motion.div layoutId={`ch-${s.channel}`} transition={base}>
      <Card accent={color} className="p-5">
        <div className="flex items-start justify-between gap-3">
          <ChannelLabel channel={s.channel} className="text-[17px]" />
          <span className="text-[34px] leading-none font-semibold tracking-[-0.02em] text-ink" title={TOTAL_FORMULA}>
            <CountUp value={s.total} />
          </span>
        </div>
        {NOT_GENERATED.includes(s.channel) && <Badge className="mt-2">Planned, not generated in this version</Badge>}
        <div className="flex flex-col gap-2 mt-4">
          {FACTORS.map((f, i) => (
            <ScoreBar
              key={f.key}
              label={f.label}
              value={s[f.key]}
              color={color}
              index={index * 6 + i}
              explain={f.explain}
              noData={(f.key === "historic_roi" || f.key === "cost") && s.noData[f.key]}
            />
          ))}
        </div>
        <p className="mt-4 text-[14.5px] leading-snug text-ink-2 text-pretty">{s.reason}</p>
        {(!s.noData.historic_roi || !s.noData.cost) && (
          <p className="mt-3 flex items-center gap-2 text-[12.5px] text-ink-3"><Badge variant="sample" /> ROI and cost come from sample data</p>
        )}
      </Card>
    </motion.div>
  );
}
