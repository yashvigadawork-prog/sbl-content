/** The same slides as the on-screen deck, as native PowerPoint text and tables (16:9, 13.33 × 7.5 in). Runs in the browser and in Node. */
import type PptxGenJS from "pptxgenjs";
import { fmtInt, fmtPct, fmtUsd } from "../format";
import { CHANNEL_LABEL } from "../channels";
import { SECTION_LABEL } from "./config";
import { CH_HEX, INK, originLabel, rangeLabel, slideList, subtitle, TITLES, SLIDE_SECTION, type SlideKey } from "./slides";
import type { ReportData } from "./data";
import type { AnalyticsChannel } from "@/types";

type Cell = PptxGenJS.TableCell;
const FONT = "Arial";
const na = "n/a";
const DIAL: Record<string, string> = { messaging: "Messaging", value_prop: "Value prop", channel: "Channel", icp: "ICP", none: "None" };

function table(s: PptxGenJS.Slide, head: string[], rows: (string | Cell)[][], y = 1.95, colW?: number[]) {
  const hdr: Cell[] = head.map((h, i) => ({ text: h, options: { bold: true, color: INK.ink3, fontSize: 11, align: i === 0 ? "left" : "right" } }));
  const body: Cell[][] = rows.map((r) => r.map((c, i) => (typeof c === "string" ? { text: c, options: { align: i === 0 ? "left" : "right" } } : c)));
  s.addTable([hdr, ...body], {
    x: 0.65, y, w: 12.03, colW, fontFace: FONT, fontSize: 13, color: INK.ink, valign: "middle",
    border: { type: "solid", pt: 0.75, color: INK.line }, rowH: 0.42, autoPage: false,
  });
}

const chCell = (ch: string, label: string): Cell => ({ text: [{ text: "● ", options: { color: CH_HEX[ch] ?? INK.ink3 } }, { text: label, options: { bold: true } }], options: { align: "left" } });

export function buildPptx(Pptx: typeof PptxGenJS, d: ReportData) {
  const p = new Pptx();
  p.layout = "LAYOUT_WIDE";
  p.title = "SBL.so distribution report";
  p.company = "SBL.so";
  const keys = slideList(d);

  keys.forEach((k: SlideKey, n) => {
    const s = p.addSlide();
    s.background = { color: "FFFFFF" };
    if (k === "title") {
      Object.values(CH_HEX).forEach((h, i) => s.addShape(p.ShapeType.roundRect, { x: 0.65 + i * 0.6, y: 0.6, w: 0.5, h: 0.09, fill: { color: h }, line: { color: h }, rectRadius: 0.04 }));
      s.addText(`SBL.SO · ${d.config.audience === "shubham" ? "FOR SHUBHAM" : "FOR THE MARKETING TEAM"}`, { x: 0.65, y: 2.3, w: 12, h: 0.4, fontFace: FONT, fontSize: 14, bold: true, color: INK.ink3, charSpacing: 3 });
      s.addText("Distribution report", { x: 0.65, y: 2.75, w: 12, h: 1.1, fontFace: FONT, fontSize: 54, bold: true, color: INK.ink });
      s.addText(subtitle(d), { x: 0.65, y: 3.9, w: 9, h: 0.6, fontFace: FONT, fontSize: 20, color: INK.ink2 });
      [["Campaign", d.campaignTitle ?? "All campaigns"], ["Period", rangeLabel(d.config)], ["Data", originLabel(d.origins)]].forEach(([a, b], i) =>
        s.addText([{ text: a, options: { color: INK.ink3, fontSize: 12, breakLine: true } }, { text: b, options: { color: INK.ink, fontSize: 14, bold: true } }], { x: 0.65 + i * 4.1, y: 6.0, w: 3.9, h: 0.9, fontFace: FONT, valign: "top" }));
      return;
    }
    s.addText(SECTION_LABEL[SLIDE_SECTION[k]].toUpperCase(), { x: 0.65, y: 0.45, w: 12, h: 0.3, fontFace: FONT, fontSize: 11, bold: true, color: INK.ink3, charSpacing: 3 });
    s.addText(TITLES[k](d), { x: 0.65, y: 0.75, w: 12, h: 0.8, fontFace: FONT, fontSize: 32, bold: true, color: INK.ink });
    s.addText(`${originLabel(d.origins)} · ${rangeLabel(d.config)} · ${d.campaignTitle ?? "All campaigns"}`, { x: 0.65, y: 6.95, w: 9, h: 0.3, fontFace: FONT, fontSize: 10, color: d.origins.includes("sample") ? INK.sample : INK.ink3 });
    s.addText(`SBL.so Distribution Engine · ${n + 1} / ${keys.length}`, { x: 8.7, y: 6.95, w: 3.98, h: 0.3, fontFace: FONT, fontSize: 10, color: INK.ink3, align: "right" });
    const t = d.totals;
    switch (k) {
      case "summary": {
        const kpis = d.config.audience === "shubham"
          ? [["Leads", fmtInt(t.leads.value)], ["SQLs", fmtInt(t.sqls.value)], ["Pipeline value", fmtUsd(d.pipeline)], ["Cost per SQL", d.costPerSql === null ? na : fmtUsd(d.costPerSql)]]
          : [["Clicks", fmtInt(t.clicks.value)], ["Click-through rate", t.impressions.value ? fmtPct(t.clicks.value / t.impressions.value) : na], ["Leads", fmtInt(t.leads.value)], ["Lead rate", t.clicks.value ? fmtPct(t.leads.value / t.clicks.value) : na]];
        kpis.forEach(([label, value], i) => {
          s.addShape(p.ShapeType.line, { x: 0.65 + i * 3.05, y: 2.0, w: 2.75, h: 0, line: { color: INK.ink, width: 2 } });
          s.addText(label, { x: 0.65 + i * 3.05, y: 2.15, w: 2.75, h: 0.4, fontFace: FONT, fontSize: 15, color: INK.ink2 });
          s.addText(value, { x: 0.65 + i * 3.05, y: 2.55, w: 2.75, h: 0.9, fontFace: FONT, fontSize: 40, bold: true, color: INK.ink });
        });
        const line = t.clicks.value ? `${fmtInt(t.clicks.value)} clicks from ${fmtInt(t.posts.value)} posts and sends brought in ${fmtInt(t.leads.value)} leads.${d.learned[0] ? ` ${d.learned[0]}` : ""}` : "No tracked activity in this period and view yet.";
        s.addText(line, { x: 0.65, y: 4.7, w: 11.5, h: 1.2, fontFace: FONT, fontSize: 18, color: INK.ink2, valign: "top" });
        break;
      }
      case "channels":
        if (!d.channels.length) { s.addText("No channel activity in this period and view.", { x: 0.65, y: 2, w: 12, h: 0.6, fontFace: FONT, fontSize: 18, color: INK.ink2 }); break; }
        table(s, ["Channel", "Impressions", "Clicks", "CTR", "Leads", "Lead rate"], d.channels.map((r) => [chCell(r.channel, r.label), fmtInt(r.impressions), fmtInt(r.clicks), r.ctr === null ? na : fmtPct(r.ctr), fmtInt(r.leads), r.leadRate === null ? na : fmtPct(r.leadRate)]));
        break;
      case "links":
        if (!d.topLinks.length) { s.addText("No link clicks in this period and view.", { x: 0.65, y: 2, w: 12, h: 0.6, fontFace: FONT, fontSize: 18, color: INK.ink2 }); break; }
        table(s, ["Channel", "Link position", "Code", "Clicks"], d.topLinks.map((l) => [chCell(l.channel, CHANNEL_LABEL[l.channel as AnalyticsChannel] ?? l.channel), l.position, `/r/${l.code}`, fmtInt(l.n)]));
        break;
      case "leads":
        s.addText([{ text: "SQLs  ", options: { color: INK.ink2, fontSize: 15 } }, { text: fmtInt(t.sqls.value), options: { bold: true, fontSize: 28 } }, { text: "     Pipeline  ", options: { color: INK.ink2, fontSize: 15 } }, { text: fmtUsd(d.pipeline), options: { bold: true, fontSize: 28 } }],
          { x: 0.65, y: 1.75, w: 12, h: 0.7, fontFace: FONT, color: INK.ink });
        if (d.bySource.length) table(s, ["Lead source", "Leads"], d.bySource.map((x) => [x.source, fmtInt(x.n)]), 2.7, [3.2, 1.3]);
        if (d.segments.length) s.addTable([
          ["ICP segment", "Leads", "Avg ICP", "SQL rate"].map((h, i) => ({ text: h, options: { bold: true, color: INK.ink3, fontSize: 11, align: i ? "right" : "left" } }) as Cell),
          ...d.segments.map((x) => [{ text: x.label, options: { align: "left" } }, { text: fmtInt(x.n), options: { align: "right" } }, { text: String(x.icp), options: { align: "right" } }, { text: fmtPct(x.sqlRate), options: { align: "right" } }] as Cell[]),
        ], { x: 5.6, y: 2.7, w: 7.08, colW: [3.9, 1, 1.05, 1.13], fontFace: FONT, fontSize: 12, color: INK.ink, border: { type: "solid", pt: 0.75, color: INK.line }, rowH: 0.42 });
        s.addText("Comments and DMs are sample data: LinkedIn, X and Instagram don't offer free read access.", { x: 0.65, y: 6.5, w: 12, h: 0.3, fontFace: FONT, fontSize: 10, color: INK.ink3 });
        break;
      case "cost":
        table(s, ["Channel", "Monthly cost", "Leads / mo", "Cost per lead", "Cost per SQL", "Pipeline per $", "ROI"], d.cost.map((r) => [
          chCell(r.channel, r.label), fmtUsd(r.monthly), fmtInt(r.leads), r.cpl === null ? na : fmtUsd(r.cpl, 2), r.cps === null ? na : fmtUsd(r.cps), r.ppd === null ? na : fmtUsd(r.ppd, 2),
          r.roi === null ? na : { text: fmtPct(r.roi), options: { bold: true, color: r.roi >= 0 ? INK.ok : INK.danger, align: "right" } },
        ]));
        s.addText(`Costs are benchmark estimates (ads + tools + hours × $25). Funnel scaled to 30 days from this ${d.days}-day period. ROI = (revenue − cost) ÷ cost.`, { x: 0.65, y: 6.5, w: 12, h: 0.3, fontFace: FONT, fontSize: 10, color: INK.ink3 });
        break;
      case "learned": {
        const items = d.learned.length ? d.learned : ["Not enough data in this period to draw conclusions."];
        s.addText(items.map((x, i) => ({ text: x, options: { bullet: { type: "number" }, paraSpaceAfter: 12, breakLine: i < items.length - 1 } })), { x: 0.65, y: 1.9, w: 7.6, h: 4.6, fontFace: FONT, fontSize: 17, color: INK.ink, valign: "top" });
        const rules = d.findings.length ? d.findings.map((f) => `${f.rule} (${DIAL[f.dial]}): ${f.detail}`).join("\n\n") : d.enoughForRules ? "None." : `Not enough data yet (${d.ruleClicks} clicks; the rules need 10).`;
        s.addText([{ text: "Rules that fired", options: { bold: true, fontSize: 14, breakLine: true, paraSpaceAfter: 10 } }, { text: rules, options: { fontSize: 12, color: INK.ink2 } }], { x: 8.6, y: 1.9, w: 4.08, h: 4.6, fontFace: FONT, color: INK.ink, valign: "top", fill: { color: INK.surface2 }, margin: 14 });
        break;
      }
      case "next": {
        const r = d.recommendation?.result;
        if (r) {
          s.addText(r.next_move, { x: 0.65, y: 1.9, w: 11.5, h: 1.8, fontFace: FONT, fontSize: 28, bold: true, color: INK.ink, valign: "top" });
          [["Why", r.why], ["Test next", r.what_to_test_next], ["Dial · rule", `${DIAL[r.dial_changed]} · ${d.recommendation?.fired?.rule ?? "no rule"}\nConfidence: ${r.confidence}`]].forEach(([a, b], i) =>
            s.addText([{ text: a, options: { color: INK.ink3, fontSize: 12, breakLine: true } }, { text: b, options: { fontSize: 14 } }], { x: 0.65 + i * 4.1, y: 4.3, w: 3.9, h: 2.2, fontFace: FONT, color: INK.ink, valign: "top" }));
        } else {
          const f = d.findings[0];
          const text = !d.enoughForRules ? `Not enough data yet: ${d.ruleClicks} tracked clicks, and the rules need 10. Keep distributing, or add one more channel.`
            : `${f ? `Change the ${DIAL[f.dial].toLowerCase()} dial: ${f.rule.toLowerCase()} (${f.detail}). ` : "No rule fired. "}Run "Get the next move" on the Dashboard to word the recommendation.`;
          s.addText(text, { x: 0.65, y: 1.9, w: 11.5, h: 2, fontFace: FONT, fontSize: 20, color: INK.ink2, valign: "top" });
        }
        break;
      }
    }
  });
  return p;
}
