import { PageHeader } from "@/components/PageHeader";
import { Card, OriginBadge, Stat } from "@/components/ui";
import { NextMove } from "@/components/measure/NextMove";
import { ChannelBars } from "@/components/measure/ChannelBars";
import { CostBenefit } from "@/components/measure/CostBenefit";
import { channelFunnel, costRows, leadBreakdown, type ChannelFunnel, type FunnelKey } from "@/lib/metrics";
import { storedRecommendation } from "@/lib/recommend";
import { getOriginFilter, originsFor } from "@/lib/state";
import { fmtInt, fmtPct, fmtUsd } from "@/lib/format";
import { personaLabel } from "@/lib/personas";
import { REVENUE_PER_CUSTOMER } from "@/lib/sample/seed";

export const dynamic = "force-dynamic";

const SOURCE: Record<string, string> = { form: "Form", email_reply: "Email reply", comment: "Comment", dm: "DM" };

function Section({ n, title, note, children }: { n: number; title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-4" aria-labelledby={`s${n}`}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[13px] font-semibold text-ink-3 tnum">{String(n).padStart(2, "0")}</span>
        <h2 id={`s${n}`} className="text-[22px] font-semibold text-ink">{title}</h2>
        {note && <p className="text-[14px] text-ink-3">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function DashboardPage() {
  const filter = await getOriginFilter();
  const origins = originsFor(filter);
  const [funnel, costs, crm, rec] = await Promise.all([channelFunnel(origins), costRows(), leadBreakdown(origins), storedRecommendation(filter)]);

  const sum = (k: FunnelKey, part?: "live" | "sample") => funnel.reduce((s, c) => s + (part ? c[part][k] : c[k]), 0);
  const split = (k: FunnelKey) => ({ live: sum(k, "live"), sample: sum(k, "sample") });
  const bars = (k: FunnelKey) => funnel.map((c: ChannelFunnel) => ({ channel: c.channel, value: c[k], live: c.live[k], sample: c.sample[k] }));
  const ratio = (a: number, b: number) => (b ? fmtPct(a / b) : "n/a");
  const hasSample = origins.includes("sample");
  const liveOnly = filter === "live";

  // CRM table views
  const bySource = Object.entries(crm.bySource.reduce<Record<string, { live: number; sample: number }>>((m, r) => {
    m[r.source_type] ??= { live: 0, sample: 0 }; m[r.source_type][r.origin] += r.n; return m;
  }, {}));
  const personas = Object.values(crm.byPersona.reduce<Record<string, { persona: string; n: number; icpSum: number; sqls: number; origins: Set<"live" | "sample"> }>>((m, r) => {
    const p = (m[r.persona] ??= { persona: r.persona, n: 0, icpSum: 0, sqls: 0, origins: new Set() });
    p.n += r.n; p.icpSum += r.icp * r.n; p.sqls += r.sqls; p.origins.add(r.origin); return m;
  }, {})).sort((a, b) => a.persona.localeCompare(b.persona));

  return (
    <div className="space-y-12">
      <PageHeader title="Dashboard" description="Last 90 days, in funnel order. Hover any number for its formula and its live / sample split." />

      <NextMove stored={rec?.value ?? null} updatedAt={rec?.updated_at ?? null} origins={origins} />

      <Section n={1} title="Reach" note={liveOnly ? "Live impressions come from Buffer post stats, which Buffer returns only after a post is sent." : undefined}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Card className="p-5 space-y-6">
            <Stat label="Impressions" value={fmtInt(sum("impressions"))} origins={origins} split={split("impressions")} formula="impressions = sum over channels, last 90 days" />
            <Stat label="Posts and sends" value={fmtInt(sum("posts"))} origins={origins} split={split("posts")} formula="posts = published, scheduled or sent assets (live) + channel history posts (sample)" />
          </Card>
          <Card className="p-5"><h3 className="mb-4 text-[15px] font-semibold text-ink">Impressions by channel</h3><ChannelBars rows={bars("impressions")} format={fmtInt} empty="No impressions recorded in this view." /></Card>
        </div>
      </Section>

      <Section n={2} title="Engagement">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Card className="p-5 space-y-6">
            <Stat label="Clicks" value={fmtInt(sum("clicks"))} origins={origins} split={split("clicks")} formula="clicks = tracked /r/ link clicks (live, bots excluded) + channel history clicks (sample)" />
            <Stat label="Click-through rate" value={ratio(sum("clicks"), sum("impressions"))} origins={origins} formula="CTR = clicks ÷ impressions" />
          </Card>
          <Card className="p-5"><h3 className="mb-4 text-[15px] font-semibold text-ink">Clicks by channel</h3><ChannelBars rows={bars("clicks")} format={fmtInt} /></Card>
        </div>
      </Section>

      <Section n={3} title="Leads">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Card className="p-5 space-y-6">
            <Stat label="Leads" value={fmtInt(sum("leads"))} origins={origins} split={split("leads")} formula="leads = live leads table rows + channel history leads (sample), last 90 days" />
            <Stat label="Lead rate" value={ratio(sum("leads"), sum("clicks"))} origins={origins} formula="lead rate = leads ÷ clicks" />
          </Card>
          <Card className="p-5"><h3 className="mb-4 text-[15px] font-semibold text-ink">Leads by channel</h3><ChannelBars rows={bars("leads")} format={fmtInt} /></Card>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="mb-1 text-[15px] font-semibold text-ink">CRM leads by source</h3>
            <p className="mb-4 text-[13px] text-ink-3">From the Leads table. Comments and DMs are sample only: LinkedIn, X and Instagram don&apos;t offer free read access.</p>
            {bySource.length === 0 ? <p className="text-[14px] text-ink-3">No leads in this view.</p> : (
              <ul className="space-y-2.5">
                {bySource.map(([src, v]) => (
                  <li key={src} className="flex items-center justify-between gap-3 text-[14.5px]" title={`${v.live} live · ${v.sample} sample`}>
                    <span className="text-ink-2">{SOURCE[src] ?? src}</span>
                    <span className="flex items-center gap-2"><span className="font-medium text-ink tnum">{fmtInt(v.live + v.sample)}</span><OriginBadge origins={(["live", "sample"] as const).filter((o) => v[o] > 0)} split={v} /></span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h3 className="mb-1 text-[15px] font-semibold text-ink">Lead quality by ICP segment</h3>
            <p className="mb-4 text-[13px] text-ink-3">Persona and ICP score per lead (AI-scored for live leads). SQL rate = leads at SQL or customer ÷ leads.</p>
            {personas.length === 0 ? <p className="text-[14px] text-ink-3">No scored leads in this view.</p> : (
              <table className="w-full text-[14px]">
                <thead><tr className="text-left text-[12.5px] text-ink-3"><th className="pb-2 font-medium">Segment</th><th className="pb-2 font-medium text-right">Leads</th><th className="pb-2 font-medium text-right" title="average ICP score, 0–100">Avg ICP</th><th className="pb-2 font-medium text-right" title="SQL rate = SQL or customer ÷ leads">SQL rate</th><th className="pb-2"><span className="sr-only">Origin</span></th></tr></thead>
                <tbody>
                  {personas.map((p) => (
                    <tr key={p.persona} className="border-t border-line">
                      <td className="py-2 pr-2 text-ink">{personaLabel(p.persona)}</td>
                      <td className="py-2 text-right tnum">{fmtInt(p.n)}</td>
                      <td className="py-2 text-right tnum">{Math.round(p.icpSum / p.n)}</td>
                      <td className="py-2 text-right tnum">{fmtPct(p.sqls / p.n)}</td>
                      <td className="py-2 pl-3 text-right"><OriginBadge origins={[...p.origins]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      </Section>

      <Section n={4} title="Pipeline">
        <Card className="grid gap-6 p-5 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="SQLs" value={fmtInt(sum("sqls"))} origins={origins} split={split("sqls")} formula="SQLs = leads at SQL or customer stage (live: HubSpot deal stage)" />
          <Stat label="Pipeline value" value={fmtUsd(sum("sqls") * REVENUE_PER_CUSTOMER)} origins={origins} formula="pipeline = SQLs × $1,188 (sample revenue per customer)" />
          <Stat label="Customers" value={fmtInt(sum("customers"))} origins={origins} split={split("customers")} formula="customers = deals marked closed won" />
          <Stat label="Revenue" value={fmtUsd(sum("revenue"))} origins={origins} split={split("revenue")} formula="revenue = customers × $1,188 (live) + channel history revenue (sample)" />
        </Card>
      </Section>

      <Section n={5} title="Cost-benefit" note="Per channel, per month.">
        <CostBenefit
          hasSample={hasSample}
          initialRate={costs[0]?.hourly_rate_usd ?? 25}
          rows={funnel.flatMap((c) => {
            const k = costs.find((r) => r.channel === c.channel);
            return k ? [{ channel: c.channel, leads90: c.leads, sqls90: c.sqls, revenue90: c.revenue, ads_usd: k.ads_usd, tools_usd: k.tools_usd, team_hours: k.team_hours, source_note: k.source_note }] : [];
          })}
        />
      </Section>
    </div>
  );
}
