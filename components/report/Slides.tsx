/** One 16:9 slide per key. Sized in container units (cqw), so the same markup fills the preview, full screen and a printed page. */
import { fmtInt, fmtPct, fmtUsd } from "@/lib/format";
import { CH_HEX, INK, originLabel, rangeLabel, subtitle, TITLES, SLIDE_SECTION, type SlideKey } from "@/lib/report/slides";
import { SECTION_LABEL } from "@/lib/report/config";
import { CHANNEL_LABEL } from "@/lib/channels";
import type { ReportData, Split } from "@/lib/report/data";
import type { AnalyticsChannel } from "@/types";

const c = (hex: string) => `#${hex}`;
const DIAL: Record<string, string> = { messaging: "Messaging", value_prop: "Value prop", channel: "Channel", icp: "ICP", none: "None" };
const splitNote = (s: Split) => (s.live && s.sample ? `${fmtInt(s.live)} live · ${fmtInt(s.sample)} sample` : s.live ? "live" : s.sample ? "sample" : "");

export function SlideFrame({ d, k, n, total }: { d: ReportData; k: SlideKey; n: number; total: number }) {
  const sample = d.origins.includes("sample");
  return (
    <div className="slide relative aspect-video w-full overflow-hidden bg-white" style={{ containerType: "inline-size", color: c(INK.ink) }}>
      {k === "title" ? <TitleSlide d={d} /> : (
        <div className="absolute inset-0 flex flex-col" style={{ padding: "4cqw 5cqw 3cqw" }}>
          <p className="font-semibold uppercase" style={{ fontSize: "1.1cqw", letterSpacing: "0.12em", color: c(INK.ink3) }}>{SECTION_LABEL[SLIDE_SECTION[k]]}</p>
          <h2 className="font-semibold" style={{ fontSize: "3.3cqw", lineHeight: 1.1, letterSpacing: "-0.02em", marginTop: "0.6cqw" }}>{TITLES[k](d)}</h2>
          <div className="flex-1 min-h-0 overflow-hidden" style={{ marginTop: "2.4cqw", marginBottom: "1.4cqw" }}><Body d={d} k={k} /></div>
          <div className="flex items-center justify-between" style={{ fontSize: "1.05cqw", color: c(INK.ink3), borderTop: `1px solid ${c(INK.line)}`, paddingTop: "1.1cqw" }}>
            <span className="flex items-center" style={{ gap: "1cqw" }}>
              <span style={{ border: `1px ${sample ? "dashed" : "solid"} ${c(sample ? INK.sample : INK.ink)}`, color: c(sample ? INK.sample : INK.ink), borderRadius: "0.4cqw", padding: "0.15cqw 0.6cqw", fontWeight: 600 }}>{originLabel(d.origins)}</span>
              <span>{rangeLabel(d.config)} · {d.campaignTitle ?? "All campaigns"}</span>
            </span>
            <span className="tnum">SBL.so Distribution Engine · {n} / {total}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function TitleSlide({ d }: { d: ReportData }) {
  return (
    <div className="absolute inset-0 flex flex-col justify-between" style={{ padding: "5cqw" }}>
      <div className="flex" style={{ gap: "0.5cqw" }}>
        {Object.values(CH_HEX).map((h) => <span key={h} style={{ width: "4cqw", height: "0.7cqw", borderRadius: "0.35cqw", background: c(h) }} />)}
      </div>
      <div>
        <p className="font-semibold uppercase" style={{ fontSize: "1.3cqw", letterSpacing: "0.12em", color: c(INK.ink3) }}>SBL.so · {d.config.audience === "shubham" ? "For Shubham" : "For the marketing team"}</p>
        <h1 className="font-bold" style={{ fontSize: "6.4cqw", lineHeight: 1, letterSpacing: "-0.035em", marginTop: "1.2cqw" }}>Distribution report</h1>
        <p style={{ fontSize: "2.1cqw", color: c(INK.ink2), marginTop: "1.6cqw", maxWidth: "60cqw" }}>{subtitle(d)}</p>
      </div>
      <dl className="grid grid-cols-3" style={{ fontSize: "1.35cqw", gap: "2cqw", borderTop: `1px solid ${c(INK.line)}`, paddingTop: "1.8cqw" }}>
        {[["Campaign", d.campaignTitle ?? "All campaigns"], ["Period", rangeLabel(d.config)], ["Data", originLabel(d.origins)]].map(([k, v]) => (
          <div key={k}><dt style={{ color: c(INK.ink3) }}>{k}</dt><dd className="font-medium" style={{ marginTop: "0.3cqw", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{v}</dd></div>
        ))}
      </dl>
    </div>
  );
}

function Kpi({ label, value, note, formula, compact }: { label: string; value: string; note?: string; formula: string; compact?: boolean }) {
  return (
    <div title={formula} style={{ borderTop: `0.25cqw solid ${c(INK.ink)}`, paddingTop: compact ? "1cqw" : "1.4cqw" }}>
      <p style={{ fontSize: "1.45cqw", color: c(INK.ink2) }}>{label}</p>
      <p className="font-semibold tnum" style={{ fontSize: compact ? "3.4cqw" : "5.2cqw", lineHeight: 1.05, letterSpacing: "-0.03em", marginTop: "0.5cqw" }}>{value}</p>
      <p style={{ fontSize: "1.1cqw", color: c(INK.ink3), marginTop: "0.5cqw" }}>{compact ? formula : note || "\u00a0"}</p>
      {!compact && <p style={{ fontSize: "1.05cqw", color: c(INK.ink3), marginTop: "0.3cqw" }}>{formula}</p>}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: "1.9cqw", color: c(INK.ink2) }}>{children}</p>;
}

function Table({ head, rows, align }: { head: string[]; rows: React.ReactNode[][]; align?: ("l" | "r")[] }) {
  return (
    <table className="w-full tnum" style={{ fontSize: "1.45cqw", borderCollapse: "collapse" }}>
      <thead>
        <tr>{head.map((h, i) => <th key={h} className="font-medium" style={{ textAlign: align?.[i] === "l" || i === 0 ? "left" : "right", color: c(INK.ink3), fontSize: "1.15cqw", padding: "0 0 0.8cqw" }}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} style={{ borderTop: `1px solid ${c(INK.line)}` }}>
            {r.map((cell, j) => <td key={j} style={{ textAlign: align?.[j] === "l" || j === 0 ? "left" : "right", padding: "0.85cqw 0" }}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const Ch = ({ ch, label }: { ch: string; label: string }) => (
  <span className="inline-flex items-center font-medium" style={{ gap: "0.7cqw" }}><span style={{ width: "1cqw", height: "1cqw", borderRadius: "50%", background: c(CH_HEX[ch] ?? INK.ink3) }} />{label}</span>
);
const na = <span style={{ color: c(INK.ink3) }}>n/a</span>;

function Body({ d, k }: { d: ReportData; k: SlideKey }) {
  const t = d.totals;
  switch (k) {
    case "summary": {
      const kpis = d.config.audience === "shubham"
        ? [
            { label: "Leads", value: fmtInt(t.leads.value), note: splitNote(t.leads.split), formula: "form, email reply, comment and DM leads" },
            { label: "SQLs", value: fmtInt(t.sqls.value), note: splitNote(t.sqls.split), formula: "leads at SQL or customer stage" },
            { label: "Pipeline value", value: fmtUsd(d.pipeline), formula: "SQLs × $1,188" },
            { label: "Cost per SQL", value: d.costPerSql === null ? "n/a" : fmtUsd(d.costPerSql), formula: "monthly cost ÷ monthly SQLs (benchmark costs)" },
          ]
        : [
            { label: "Clicks", value: fmtInt(t.clicks.value), note: splitNote(t.clicks.split), formula: "tracked link clicks, bots excluded" },
            { label: "Click-through rate", value: t.impressions.value ? fmtPct(t.clicks.value / t.impressions.value) : "n/a", formula: "clicks ÷ impressions" },
            { label: "Leads", value: fmtInt(t.leads.value), note: splitNote(t.leads.split), formula: "form, email reply, comment and DM leads" },
            { label: "Lead rate", value: t.clicks.value ? fmtPct(t.leads.value / t.clicks.value) : "n/a", formula: "leads ÷ clicks" },
          ];
      return (
        <div className="flex h-full flex-col justify-between">
          <div className="grid grid-cols-4" style={{ gap: "3cqw" }}>{kpis.map((x) => <Kpi key={x.label} {...x} />)}</div>
          <p style={{ fontSize: "1.8cqw", lineHeight: 1.35, color: c(INK.ink2), maxWidth: "80cqw" }}>
            {t.clicks.value ? <>{fmtInt(t.clicks.value)} clicks from {fmtInt(t.posts.value)} posts and sends brought in {fmtInt(t.leads.value)} leads{d.learned[0] ? `. ${d.learned[0]}` : "."}</> : "No tracked activity in this period and view yet."}
          </p>
        </div>
      );
    }
    case "channels": {
      if (!d.channels.length) return <Empty>No channel activity in this period and view.</Empty>;
      const max = Math.max(...d.channels.map((r) => r.clicks), 1);
      return (
        <Table
          head={["Channel", "Impressions", "Clicks", "", "CTR", "Leads", "Lead rate"]}
          rows={d.channels.map((r) => [
            <Ch key="c" ch={r.channel} label={r.label} />, fmtInt(r.impressions), fmtInt(r.clicks),
            <span key="b" className="inline-block" style={{ width: "14cqw", height: "1cqw", borderRadius: "0.5cqw", background: c(INK.surface2), verticalAlign: "middle", textAlign: "left" }}><span className="block h-full" style={{ width: `${(r.clicks / max) * 100}%`, borderRadius: "0.5cqw", background: c(CH_HEX[r.channel]) }} /></span>,
            r.ctr === null ? na : fmtPct(r.ctr), fmtInt(r.leads), r.leadRate === null ? na : fmtPct(r.leadRate),
          ])}
        />
      );
    }
    case "links":
      return d.topLinks.length ? (
        <Table head={["Channel", "Link position", "Code", "Clicks"]} align={["l", "l", "l", "r"]}
          rows={d.topLinks.map((l) => [<Ch key="c" ch={l.channel} label={CHANNEL_LABEL[l.channel as AnalyticsChannel] ?? l.channel} />, l.position, <span key="k" className="font-mono">/r/{l.code}</span>, fmtInt(l.n)])} />
      ) : <Empty>No link clicks in this period and view.</Empty>;
    case "leads":
      return (
        <div className="grid h-full grid-cols-[1fr_1.5fr]" style={{ gap: "4cqw" }}>
          <div className="flex flex-col" style={{ gap: "2cqw" }}>
            <div className="grid grid-cols-2" style={{ gap: "2cqw" }}>
              <Kpi compact label="SQLs" value={fmtInt(t.sqls.value)} formula="SQL or customer stage" />
              <Kpi compact label="Pipeline" value={fmtUsd(d.pipeline)} formula="SQLs × $1,188" />
            </div>
            {d.bySource.length ? (
              <Table head={["Lead source", "Leads"]} rows={d.bySource.map((s) => [s.source, <span key="n">{fmtInt(s.n)} <span style={{ color: c(INK.ink3), fontSize: "1.05cqw" }}>{splitNote(s.split)}</span></span>])} />
            ) : <Empty>No leads in this period.</Empty>}
          </div>
          <div className="flex flex-col justify-between" style={{ gap: "2cqw" }}>
            {d.segments.length ? (
              <Table head={["ICP segment", "Leads", "Avg ICP", "SQL rate"]} rows={d.segments.map((s) => [s.label, fmtInt(s.n), String(s.icp), fmtPct(s.sqlRate)])} />
            ) : <Empty>No scored leads in this period.</Empty>}
            <p style={{ fontSize: "1.05cqw", color: c(INK.ink3) }}>Comments and DMs are sample data: LinkedIn, X and Instagram don&apos;t offer free read access. SQL rate = SQL or customer ÷ leads.</p>
          </div>
        </div>
      );
    case "cost":
      return (
        <div className="flex h-full flex-col justify-between" style={{ gap: "1.5cqw" }}>
          <Table
            head={["Channel", "Monthly cost", "Leads / mo", "Cost per lead", "Cost per SQL", "Pipeline per $", "ROI"]}
            rows={d.cost.map((r) => [
              <Ch key="c" ch={r.channel} label={r.label} />, fmtUsd(r.monthly), fmtInt(r.leads), r.cpl === null ? na : fmtUsd(r.cpl, 2), r.cps === null ? na : fmtUsd(r.cps),
              r.ppd === null ? na : fmtUsd(r.ppd, 2), r.roi === null ? na : <span key="r" style={{ color: c(r.roi >= 0 ? INK.ok : INK.danger), fontWeight: 600 }}>{fmtPct(r.roi)}</span>,
            ])}
          />
          <p style={{ fontSize: "1.05cqw", color: c(INK.ink3) }}>Costs are benchmark estimates (ads + tools + hours × $25), sources in the app. Funnel scaled to 30 days from this {d.days}-day period. ROI = (revenue − cost) ÷ cost.</p>
        </div>
      );
    case "learned":
      return d.learned.length || d.findings.length ? (
        <div className="grid h-full grid-cols-[1.6fr_1fr]" style={{ gap: "4cqw" }}>
          <ol style={{ display: "flex", flexDirection: "column", gap: "1.8cqw" }}>
            {d.learned.map((x, i) => (
              <li key={i} className="flex" style={{ gap: "1.4cqw", fontSize: "1.9cqw", lineHeight: 1.35 }}>
                <span className="font-semibold tnum" style={{ color: c(INK.ink3) }}>{String(i + 1).padStart(2, "0")}</span><span>{x}</span>
              </li>
            ))}
          </ol>
          <div style={{ background: c(INK.surface2), borderRadius: "1cqw", padding: "2cqw" }}>
            <p className="font-semibold" style={{ fontSize: "1.4cqw" }}>Rules that fired</p>
            {d.findings.length ? d.findings.map((f) => (
              <div key={f.rule + f.detail} style={{ marginTop: "1.4cqw" }}>
                <p className="font-medium" style={{ fontSize: "1.35cqw" }}>{f.rule} <span style={{ color: c(INK.ink3) }}>· {DIAL[f.dial]}</span></p>
                <p style={{ fontSize: "1.2cqw", color: c(INK.ink2) }}>{f.detail}</p>
              </div>
            )) : <p style={{ fontSize: "1.3cqw", color: c(INK.ink2), marginTop: "1cqw" }}>{d.enoughForRules ? "None." : `Not enough data yet (${d.ruleClicks} clicks; the rules need 10).`}</p>}
          </div>
        </div>
      ) : <Empty>Not enough data in this period to draw conclusions.</Empty>;
    case "next": {
      const r = d.recommendation?.result;
      if (r) return (
        <div className="flex h-full flex-col justify-between">
          <p className="font-semibold" style={{ fontSize: "3.1cqw", lineHeight: 1.18, letterSpacing: "-0.02em", maxWidth: "78cqw" }}>{r.next_move}</p>
          <div className="grid grid-cols-3" style={{ gap: "3cqw", fontSize: "1.3cqw", lineHeight: 1.4 }}>
            <div><p style={{ color: c(INK.ink3) }}>Why</p><p style={{ marginTop: "0.5cqw" }}>{r.why}</p></div>
            <div><p style={{ color: c(INK.ink3) }}>Test next</p><p style={{ marginTop: "0.5cqw" }}>{r.what_to_test_next}</p></div>
            <div><p style={{ color: c(INK.ink3) }}>Dial · rule</p><p style={{ marginTop: "0.5cqw" }}>{DIAL[r.dial_changed]} · {d.recommendation?.fired?.rule ?? "no rule"}</p><p style={{ color: c(INK.ink3), marginTop: "0.5cqw" }}>Confidence: {r.confidence}</p></div>
          </div>
        </div>
      );
      if (d.recommendation?.notEnoughData || !d.enoughForRules) return <Empty>Not enough data yet: {d.ruleClicks} tracked clicks, and the rules need 10. Next step: keep distributing, or add one more channel.</Empty>;
      const f = d.findings[0];
      return <Empty>{f ? `Change the ${DIAL[f.dial].toLowerCase()} dial: ${f.rule.toLowerCase()} (${f.detail}). ` : "No rule fired. "}Click &ldquo;Get the next move&rdquo; on the Dashboard to word the recommendation for this view.</Empty>;
    }
    default:
      return null;
  }
}
