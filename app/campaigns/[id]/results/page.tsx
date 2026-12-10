import QRCode from "qrcode";
import { Link2 } from "lucide-react";
import { Badge, Card, EmptyState, OriginBadge, Stat } from "@/components/ui";
import { NextMove } from "@/components/measure/NextMove";
import { ChannelBars } from "@/components/measure/ChannelBars";
import { campaignLinks, leadBreakdown, CHANNELS } from "@/lib/metrics";
import { getCampaign } from "@/lib/queries";
import { storedRecommendation } from "@/lib/recommend";
import { getOriginFilter, getState, originsFor } from "@/lib/state";
import { absoluteUrl } from "@/lib/links";
import { ASSET_LABEL, channelColor, CHANNEL_LABEL } from "@/lib/channels";
import { fmtDateTime, fmtInt, fmtPct } from "@/lib/format";
import type { BufferPostStats } from "@/lib/buffer";
import type { AssetChannel } from "@/types";

export const dynamic = "force-dynamic";

const POSITION: Record<string, string> = { main_cta: "Main CTA", inline_1: "Inline link", ps: "P.S. link" };
const SOURCE: Record<string, string> = { form: "Form", email_reply: "Email reply", comment: "Comment", dm: "DM" };

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const filter = await getOriginFilter();
  const origins = originsFor(filter);
  const [campaign, links, crm, rec, sample] = await Promise.all([
    getCampaign(id), campaignLinks(id, origins), leadBreakdown(origins, id), storedRecommendation(filter, id), getState<{ campaignId: string }>("sample_campaign"),
  ]);
  const isSample = sample?.value.campaignId === id;

  if (!links.length) {
    return <EmptyState icon={Link2} title="No tracking links yet" body="Links are created when you approve an asset in Content. Approve one, share its link, and clicks show up here." />;
  }

  const qr = Object.fromEntries(await Promise.all(links.map(async (l) => [l.code, await QRCode.toString(absoluteUrl(`/r/${l.code}`), { type: "svg", margin: 0, color: { dark: "#16171b", light: "#ffffff" } })] as const)));
  const clicks = links.reduce((s, l) => s + l.live + l.sample, 0);
  const clickSplit = { live: links.reduce((s, l) => s + l.live, 0), sample: links.reduce((s, l) => s + l.sample, 0) };
  const leadSplit = { live: 0, sample: 0 };
  for (const r of crm.bySource) leadSplit[r.origin] += r.n;
  const leads = leadSplit.live + leadSplit.sample;
  const sqls = crm.byPersona.reduce((s, p) => s + p.sqls, 0);

  // Channel overview: clicks and leads per channel for this campaign.
  const byChannel = CHANNELS.map((ch) => {
    const ls = links.filter((l) => l.channel === ch);
    const live = ls.reduce((s, l) => s + l.live, 0), smp = ls.reduce((s, l) => s + l.sample, 0);
    return { channel: ch, value: live + smp, live, sample: smp };
  });
  const leadRows = CHANNELS.map((ch) => {
    const rs = crm.bySource.filter((r) => r.channel === ch);
    return { channel: ch, value: rs.reduce((s, r) => s + r.n, 0), live: rs.filter((r) => r.origin === "live").reduce((s, r) => s + r.n, 0), sample: rs.filter((r) => r.origin === "sample").reduce((s, r) => s + r.n, 0) };
  });

  // One row per asset, its links nested.
  const assets = [...new Map(links.map((l) => [l.asset_id, l])).values()];

  return (
    <div className="space-y-10">
      <Card className="grid gap-6 p-5 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Clicks" value={fmtInt(clicks)} origins={origins} split={clickSplit} formula="clicks on this campaign's /r/ tracking links (bots excluded)" />
        <Stat label="Leads" value={fmtInt(leads)} origins={origins} split={leadSplit} formula="leads tied to this campaign (form, email reply, comment, DM)" />
        <Stat label="Lead rate" value={clicks ? fmtPct(leads / clicks) : "n/a"} origins={origins} formula="lead rate = leads ÷ clicks" />
        <Stat label="SQLs" value={fmtInt(sqls)} origins={origins} formula="leads at SQL or customer stage (live: from HubSpot)" />
      </Card>

      <NextMove stored={rec?.value ?? null} updatedAt={rec?.updated_at ?? null} origins={origins} campaignId={id} />

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <h2 className="text-[16px] font-semibold text-ink">The original post</h2>
          <p className="mt-2 text-[14.5px] text-ink-2">
            {isSample ? "Sample campaign: there is no real original post." : "SBL.so's own site analytics aren't connected, so the original article's traffic isn't measured here. Every asset links back to it."}
          </p>
          {campaign?.source_url && <a href={campaign.source_url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-[14px] font-medium text-ink underline underline-offset-2">Open the original</a>}
        </Card>
        <Card className="p-5"><h2 className="mb-4 text-[16px] font-semibold text-ink">Clicks by channel</h2><ChannelBars rows={byChannel} format={fmtInt} /></Card>
        <Card className="p-5"><h2 className="mb-4 text-[16px] font-semibold text-ink">Leads by channel</h2><ChannelBars rows={leadRows} format={fmtInt} empty="No leads for this campaign in this view." /></Card>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-[22px] font-semibold text-ink">Engagement per asset and link</h2>
          <p className="mt-1 text-[14px] text-ink-3">Clicks per tracking link and position. Scan a QR code to open the tracked link. Buffer stats appear once Buffer has sent a post and returned metrics.</p>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {assets.map((a) => {
            const bm = a.buffer_metrics as BufferPostStats | null;
            return (
              <Card key={a.asset_id} className="p-5" accent={channelColor(a.asset_channel as AssetChannel).color}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[16px] font-semibold text-ink">{ASSET_LABEL[a.asset_channel as AssetChannel] ?? a.asset_channel}</h3>
                  <span className="flex items-center gap-2"><Badge>{a.status}</Badge>{isSample && <Badge variant="sample" />}</span>
                </div>
                <ul className="mt-4 divide-y divide-line">
                  {links.filter((l) => l.asset_id === a.asset_id).map((l) => (
                    <li key={l.code} className="flex items-center gap-4 py-3">
                      <span className="size-16 shrink-0 rounded-md border border-line bg-white p-1.5 [&_svg]:size-full" role="img" aria-label={`QR code for the tracked link ${l.code}`} dangerouslySetInnerHTML={{ __html: qr[l.code] }} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-medium text-ink">{POSITION[l.position] ?? l.position}</p>
                        <p className="truncate font-mono text-[13px] text-ink-3">{absoluteUrl(`/r/${l.code}`)}</p>
                      </div>
                      <span className="text-right" title={`${l.live} live · ${l.sample} sample`}>
                        <span className="block text-[24px] font-semibold leading-none text-ink tnum">{fmtInt(l.live + l.sample)}</span>
                        <span className="text-[12.5px] text-ink-3">clicks</span>
                      </span>
                    </li>
                  ))}
                </ul>
                {a.asset_channel === "linkedin" || a.asset_channel === "x_thread" || a.asset_channel === "short_video" ? (
                  <div className="mt-3 border-t border-line pt-3 text-[13.5px] text-ink-2">
                    {bm?.metrics?.length ? (
                      <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <Badge variant="live" /><span>Buffer · {bm.status}</span>{bm.metrics.map((m) => <span key={m.name} title={m.description ?? undefined}>{m.name}: <span className="font-medium text-ink tnum">{fmtInt(m.value)}</span></span>)}
                        {bm.metricsUpdatedAt && <span className="text-ink-3">Buffer, {fmtDateTime(bm.metricsUpdatedAt)}</span>}
                      </p>
                    ) : bm ? (
                      <p>Buffer status: {bm.status}. No post stats returned yet{bm.status === "sent" ? "" : "; Buffer only reports stats after a post is sent"}.</p>
                    ) : (
                      <p className="text-ink-3">Not in Buffer, so no post stats. Comments and DMs can&apos;t be read through Buffer&apos;s API.</p>
                    )}
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[22px] font-semibold text-ink">Leads by channel and source</h2>
        <Card className="overflow-x-auto">
          {crm.bySource.length === 0 ? <p className="p-5 text-[14px] text-ink-3">No leads for this campaign in this view yet. Share the lead form at /l/{id}.</p> : (
            <table className="w-full min-w-[560px] text-[14px]">
              <thead><tr className="border-b border-line text-left text-[12.5px] text-ink-3"><th className="px-5 py-2.5 font-medium">Channel</th>{Object.values(SOURCE).map((s) => <th key={s} className="px-3 py-2.5 font-medium text-right">{s}</th>)}<th className="px-5 py-2.5 font-medium text-right">Total</th></tr></thead>
              <tbody>
                {[...new Set(crm.bySource.map((r) => r.channel))].map((ch) => {
                  const rs = crm.bySource.filter((r) => r.channel === ch);
                  return (
                    <tr key={ch} className="border-b border-line last:border-0">
                      <td className="px-5 py-3 text-ink">{CHANNEL_LABEL[ch as keyof typeof CHANNEL_LABEL] ?? "Direct (no tracking code)"}</td>
                      {Object.keys(SOURCE).map((s) => <td key={s} className="px-3 py-3 text-right tnum text-ink-2">{fmtInt(rs.filter((r) => r.source_type === s).reduce((a, r) => a + r.n, 0))}</td>)}
                      <td className="px-5 py-3 text-right"><span className="inline-flex items-center gap-2 font-medium tnum text-ink">{fmtInt(rs.reduce((a, r) => a + r.n, 0))}<OriginBadge origins={[...new Set(rs.map((r) => r.origin))]} /></span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      </section>
    </div>
  );
}
