"use client";
import { useState } from "react";
import { Badge, Card } from "@/components/ui";
import { channelColor, CHANNEL_LABEL } from "@/lib/channels";
import { fmtInt, fmtPct, fmtUsd } from "@/lib/format";
import type { AnalyticsChannel } from "@/types";

export type CostBenefitRow = {
  channel: AnalyticsChannel; leads90: number; sqls90: number; revenue90: number;
  ads_usd: number; tools_usd: number; team_hours: number; source_note: string;
};

const PIPELINE_PER_SQL = 1188;
const F = {
  cost: "monthly cost = ads + tools + hours × rate (benchmark estimate)",
  cpl: "cost per lead = monthly cost ÷ monthly leads (90-day leads × 30 ÷ 90)",
  cps: "cost per SQL = monthly cost ÷ monthly SQLs",
  ppd: "pipeline per $ = (monthly SQLs × $1,188) ÷ monthly cost",
  roi: "ROI = (monthly revenue − monthly cost) ÷ monthly cost",
};

/** Hourly rate is an editable assumption: changing it recalculates on screen and saves nothing (SAMPLE_DATA_SPEC §3). */
export function CostBenefit({ rows, initialRate, hasSample }: { rows: CostBenefitRow[]; initialRate: number; hasSample: boolean }) {
  const [rate, setRate] = useState(initialRate);
  const calc = rows.map((r) => {
    const cost = r.ads_usd + r.tools_usd + r.team_hours * rate;
    const leads = (r.leads90 * 30) / 90, sqls = (r.sqls90 * 30) / 90, revenue = (r.revenue90 * 30) / 90;
    return { ...r, cost, leads, sqls, cpl: leads ? cost / leads : null, cps: sqls ? cost / sqls : null, ppd: cost ? (sqls * PIPELINE_PER_SQL) / cost : null, roi: cost ? (revenue - cost) / cost : null };
  });
  const dash = <span className="text-ink-3">n/a</span>;
  return (
    <Card className="overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
        <p className="flex items-center gap-2 text-[14px] text-ink-2">
          <Badge variant="sample" /> Costs are benchmark estimates (hover a channel for the source). {hasSample ? "Leads and SQLs follow the switch above." : "No sample history in this view, so most ratios are n/a."}
        </p>
        <label className="flex items-center gap-2 text-[14px] text-ink-2">
          Team hourly rate (assumption)
          <span className="flex items-center rounded-lg border border-line-strong bg-surface px-2">
            $<input type="number" min={0} max={500} value={rate} onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))} className="h-8 w-14 bg-transparent px-1 text-ink tnum outline-none" aria-label="Team hourly rate in US dollars" />
          </span>
        </label>
      </div>
      <table className="w-full min-w-[820px] text-left text-[14px]">
        <thead>
          <tr className="border-y border-line text-[12.5px] text-ink-3">
            <th className="px-5 py-2.5 font-medium">Channel</th>
            <th className="px-3 py-2.5 font-medium text-right" title={F.cost}>Monthly cost</th>
            <th className="px-3 py-2.5 font-medium text-right">Leads / mo</th>
            <th className="px-3 py-2.5 font-medium text-right" title={F.cpl}>Cost per lead</th>
            <th className="px-3 py-2.5 font-medium text-right" title={F.cps}>Cost per SQL</th>
            <th className="px-3 py-2.5 font-medium text-right" title={F.ppd}>Pipeline per $</th>
            <th className="px-5 py-2.5 font-medium text-right" title={F.roi}>ROI</th>
          </tr>
        </thead>
        <tbody>
          {calc.map((r) => (
            <tr key={r.channel} className="border-b border-line last:border-0">
              <td className="px-5 py-3" title={r.source_note}>
                <span className="flex items-center gap-2 font-medium text-ink"><span className="size-2.5 rounded-full" style={{ background: channelColor(r.channel).color }} />{CHANNEL_LABEL[r.channel]}</span>
              </td>
              <td className="px-3 py-3 text-right tnum text-ink" title={`${fmtUsd(r.ads_usd)} ads + ${fmtUsd(r.tools_usd)} tools + ${r.team_hours} h × ${fmtUsd(rate)}`}>{fmtUsd(r.cost)}</td>
              <td className="px-3 py-3 text-right tnum text-ink-2">{fmtInt(r.leads)}</td>
              <td className="px-3 py-3 text-right tnum text-ink" title={F.cpl}>{r.cpl === null ? dash : fmtUsd(r.cpl, 2)}</td>
              <td className="px-3 py-3 text-right tnum text-ink" title={F.cps}>{r.cps === null ? dash : fmtUsd(r.cps)}</td>
              <td className="px-3 py-3 text-right tnum text-ink" title={F.ppd}>{r.ppd === null ? dash : fmtUsd(r.ppd, 2)}</td>
              <td className="px-5 py-3 text-right tnum font-medium" title={F.roi} style={{ color: r.roi === null ? undefined : r.roi >= 0 ? "var(--ok)" : "var(--danger)" }}>{r.roi === null ? dash : fmtPct(r.roi)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-5 py-3 text-[13px] text-ink-3 border-t border-line">Hover any column for its formula. 90-day funnel scaled to a month (× 30 ÷ 90). Pipeline uses $1,188 per SQL (the sample revenue per customer).</p>
    </Card>
  );
}
