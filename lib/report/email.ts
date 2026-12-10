/** Stakeholder summary email: the same numbers as the deck, as table-based HTML with inline styles (email clients) plus plain text. */
import { fmtInt, fmtPct, fmtUsd } from "../format";
import { AUDIENCE_LABEL, configToParams } from "./config";
import { CH_HEX, INK, originLabel, rangeLabel } from "./slides";
import type { ReportData } from "./data";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const F = "font-family:Arial,Helvetica,sans-serif;";
const DIAL: Record<string, string> = { messaging: "Messaging", value_prop: "Value prop", channel: "Channel", icp: "ICP", none: "None" };

export function reportEmail(d: ReportData, appUrl: string) {
  const on = (s: string) => d.config.sections.includes(s as never);
  const t = d.totals;
  const deckUrl = `${appUrl}/reports?${configToParams(d.config)}`;
  const subject = `SBL.so distribution report · ${rangeLabel(d.config)}${d.campaignTitle ? ` · ${d.campaignTitle}` : ""}`;
  const kpis: [string, string][] = d.config.audience === "shubham"
    ? [["Leads", fmtInt(t.leads.value)], ["SQLs", fmtInt(t.sqls.value)], ["Pipeline", fmtUsd(d.pipeline)], ["Cost per SQL", d.costPerSql === null ? "n/a" : fmtUsd(d.costPerSql)]]
    : [["Clicks", fmtInt(t.clicks.value)], ["CTR", t.impressions.value ? fmtPct(t.clicks.value / t.impressions.value) : "n/a"], ["Leads", fmtInt(t.leads.value)], ["Lead rate", t.clicks.value ? fmtPct(t.leads.value / t.clicks.value) : "n/a"]];

  const h2 = (s: string) => `<h2 style="${F}font-size:17px;margin:28px 0 10px;color:#${INK.ink}">${s}</h2>`;
  const th = (s: string, right = true) => `<th style="${F}font-size:12px;font-weight:600;color:#${INK.ink3};text-align:${right ? "right" : "left"};padding:6px 0;border-bottom:1px solid #${INK.line}">${s}</th>`;
  const td = (s: string, right = true) => `<td style="${F}font-size:14px;color:#${INK.ink};text-align:${right ? "right" : "left"};padding:8px 0;border-bottom:1px solid #${INK.line}">${s}</td>`;
  const dot = (ch: string, label: string) => `<span style="color:#${CH_HEX[ch] ?? INK.ink3}">●</span>&nbsp;${esc(label)}`;
  const tbl = (head: string, rows: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${head}</tr>${rows}</table>`;

  const parts: string[] = [];
  const text: string[] = [`SBL.so distribution report for ${AUDIENCE_LABEL[d.config.audience]}`, `${rangeLabel(d.config)} · ${d.campaignTitle ?? "All campaigns"} · ${originLabel(d.origins)}`, ""];

  if (on("summary")) {
    parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${kpis.map(([l, v]) => `<td width="25%" style="${F}padding:14px 10px 14px 0;border-top:2px solid #${INK.ink};vertical-align:top"><div style="font-size:13px;color:#${INK.ink2}">${l}</div><div style="font-size:28px;font-weight:700;color:#${INK.ink};margin-top:4px">${v}</div></td>`).join("")}</tr></table>`);
    text.push("SUMMARY", ...kpis.map(([l, v]) => `- ${l}: ${v}`), "");
  }
  if (on("channels") && d.channels.length) {
    parts.push(h2("Channel performance"), tbl(th("Channel", false) + th("Clicks") + th("CTR") + th("Leads") + th("Lead rate"),
      d.channels.map((r) => `<tr>${td(dot(r.channel, r.label), false)}${td(fmtInt(r.clicks))}${td(r.ctr === null ? "n/a" : fmtPct(r.ctr))}${td(fmtInt(r.leads))}${td(r.leadRate === null ? "n/a" : fmtPct(r.leadRate))}</tr>`).join("")));
    text.push("CHANNEL PERFORMANCE", ...d.channels.map((r) => `- ${r.label}: ${fmtInt(r.clicks)} clicks, ${fmtInt(r.leads)} leads`), "");
  }
  if (on("leads")) {
    parts.push(h2("Leads and pipeline"), `<p style="${F}font-size:14px;color:#${INK.ink};margin:0 0 10px">${fmtInt(t.sqls.value)} SQLs · ${fmtUsd(d.pipeline)} pipeline (SQLs × $1,188)</p>`,
      d.bySource.length ? tbl(th("Source", false) + th("Leads"), d.bySource.map((s) => `<tr>${td(esc(s.source), false)}${td(fmtInt(s.n))}</tr>`).join("")) : "");
    text.push("LEADS AND PIPELINE", `- ${fmtInt(t.sqls.value)} SQLs, ${fmtUsd(d.pipeline)} pipeline`, ...d.bySource.map((s) => `- ${s.source}: ${fmtInt(s.n)}`), "");
  }
  if (on("cost") && d.cost.length) {
    parts.push(h2("Cost-benefit (per month)"), tbl(th("Channel", false) + th("Cost") + th("Cost per SQL") + th("ROI"),
      d.cost.map((r) => `<tr>${td(dot(r.channel, r.label), false)}${td(fmtUsd(r.monthly))}${td(r.cps === null ? "n/a" : fmtUsd(r.cps))}${td(r.roi === null ? "n/a" : `<span style="color:#${r.roi >= 0 ? INK.ok : INK.danger}">${fmtPct(r.roi)}</span>`)}</tr>`).join("")),
      `<p style="${F}font-size:12px;color:#${INK.ink3};margin:8px 0 0">Costs are benchmark estimates (ads + tools + hours × $25).</p>`);
    text.push("COST-BENEFIT (benchmark estimates)", ...d.cost.map((r) => `- ${r.label}: ${fmtUsd(r.monthly)}/mo, cost per SQL ${r.cps === null ? "n/a" : fmtUsd(r.cps)}`), "");
  }
  if (on("learned") && d.learned.length) {
    parts.push(h2("What we learned"), `<ol style="${F}font-size:14px;color:#${INK.ink};padding-left:20px;margin:0">${d.learned.map((x) => `<li style="margin:0 0 8px">${esc(x)}</li>`).join("")}</ol>`);
    text.push("WHAT WE LEARNED", ...d.learned.map((x, i) => `${i + 1}. ${x}`), "");
  }
  if (on("next")) {
    const r = d.recommendation?.result;
    const body = r ? `<p style="${F}font-size:17px;font-weight:700;color:#${INK.ink};margin:0 0 6px">${esc(r.next_move)}</p><p style="${F}font-size:14px;color:#${INK.ink2};margin:0">${esc(r.why)} Dial: ${DIAL[r.dial_changed]}. Test next: ${esc(r.what_to_test_next)}</p>`
      : `<p style="${F}font-size:14px;color:#${INK.ink2};margin:0">${d.enoughForRules ? "No recommendation calculated for this view yet." : `Not enough data yet: ${d.ruleClicks} tracked clicks; the rules need 10.`}</p>`;
    parts.push(h2("Next step"), body);
    text.push("NEXT STEP", r ? `${r.next_move} (dial: ${DIAL[r.dial_changed]})` : d.enoughForRules ? "No recommendation calculated for this view yet." : "Not enough data yet.", "");
  }

  const sample = d.origins.includes("sample");
  const html = `<!doctype html><html><body style="margin:0;background:#F6F6F7"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;border:1px solid #${INK.line};border-radius:12px"><tr><td style="padding:28px 32px">
<div style="${F}font-size:12px;font-weight:700;letter-spacing:2px;color:#${INK.ink3}">SBL.SO · DISTRIBUTION REPORT</div>
<h1 style="${F}font-size:24px;margin:8px 0 4px;color:#${INK.ink}">For ${esc(AUDIENCE_LABEL[d.config.audience])}</h1>
<p style="${F}font-size:14px;color:#${INK.ink2};margin:0 0 20px">${esc(rangeLabel(d.config))} · ${esc(d.campaignTitle ?? "All campaigns")} · <strong style="color:#${sample ? INK.sample : INK.ink}">${originLabel(d.origins)}</strong></p>
${parts.join("\n")}
<p style="margin:28px 0 0"><a href="${esc(deckUrl)}" style="${F}display:inline-block;background:#${INK.ink};color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 16px;border-radius:8px">Open the full deck</a></p>
<p style="${F}font-size:12px;color:#${INK.ink3};margin:24px 0 0">${sample ? "Contains sample data, labelled as such. " : ""}Every number comes from the SBL.so Distribution Engine's own tables. Internal report; reply to this email to stop receiving it.</p>
</td></tr></table></td></tr></table></body></html>`;
  text.push(`Full deck: ${deckUrl}`, sample ? "Contains sample data, labelled as such." : "");
  return { subject, html, text: text.join("\n") };
}
