"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, RefreshCw, X as XIcon, Info, Users } from "lucide-react";
import { Badge, Button, Card, ChannelLabel, EmptyState, ErrorState, Tabs } from "@/components/ui";
import { postJSON, ApiError } from "@/lib/api-client";
import { personaLabel } from "@/lib/personas";
import { base } from "@/lib/motion";
import { cn } from "@/lib/cn";
import type { AnalyticsChannel, Lead, LeadSource, LeadStage } from "@/types";

export type LeadRow = Lead & { campaign_title: string | null; hubspot_label: string | null; deal_url: string | null };

const SOURCE_LABEL: Record<LeadSource, string> = { form: "Form", email_reply: "Email reply", comment: "Comment", dm: "DM" };
const STAGE_LABEL: Record<LeadStage, string> = { new: "New", contacted: "Contacted", sql: "SQL", customer: "Customer", lost: "Lost" };
const fmtDate = (d: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));

type Err = { service: string; message: string } | null;
const toErr = (e: unknown): Err => (e instanceof ApiError ? { service: e.service, message: e.message } : { service: "App", message: String(e) });

export function LeadsBoard({ leads }: { leads: LeadRow[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<LeadSource | "all">("all");
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<Err>(null);
  const [note, setNote] = useState<string | null>(null);

  const count = (s: LeadSource) => leads.filter((l) => l.source_type === s).length;
  const shown = useMemo(() => leads.filter((l) => tab === "all" || l.source_type === tab), [leads, tab]);
  const sel = leads.find((l) => l.id === open) ?? null;

  async function run(label: string, body: object) {
    setBusy(label); setErr(null); setNote(null);
    try {
      const r = await postJSON<{ synced?: number; errors?: string[] }>("/api/hubspot/sync", body);
      if (r.synced !== undefined) setNote(`Pulled ${r.synced} deal stage${r.synced === 1 ? "" : "s"} from HubSpot${r.errors?.length ? `; ${r.errors.length} failed: ${r.errors[0]}` : ""}.`);
      router.refresh();
    } catch (e) { setErr(toErr(e)); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs<LeadSource | "all">
          value={tab} onChange={setTab}
          items={[{ value: "all", label: "All", count: leads.length }, ...(["form", "email_reply", "comment", "dm"] as LeadSource[]).map((s) => ({ value: s, label: SOURCE_LABEL[s], count: count(s) }))]}
        />
        <Button size="sm" variant="ghost" loading={busy === "sync"} disabled={!!busy} onClick={() => run("sync", {})}><RefreshCw className="size-4" />Refresh stages from HubSpot</Button>
      </div>

      {(tab === "comment" || tab === "dm") && (
        <p className="flex gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-[13.5px] text-ink-2">
          <Info className="mt-0.5 size-4 shrink-0" />Comments and DMs: LinkedIn, X and Instagram don&apos;t offer free read access, so this tab uses sample data. Live form and email-reply leads are real.
        </p>
      )}
      {err && <ErrorState service={err.service} message={err.message} />}
      {note && <p className="text-[13.5px] text-ink-2" role="status">{note}</p>}

      {shown.length === 0 ? (
        <EmptyState icon={Users} title="No leads yet" body="Share a tracking link or the lead form, or load sample data." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-line text-[12.5px] font-medium text-ink-3">
                <th className="px-4 py-3 font-medium">Lead</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Persona</th>
                <th className="px-4 py-3 font-medium">ICP score</th>
                <th className="px-4 py-3 font-medium">Stage</th>
                <th className="px-4 py-3 font-medium">Received (IST)</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">Origin</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id} onClick={() => setOpen(l.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpen(l.id)}
                  className={cn("cursor-pointer border-b border-line last:border-0 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none", open === l.id && "bg-surface-2")}>
                  <td className="px-4 py-3"><span className="block font-medium text-ink">{l.name ?? l.email}</span><span className="block text-[13px] text-ink-3">{l.company ?? l.email}</span></td>
                  <td className="px-4 py-3"><span className="block text-ink-2">{SOURCE_LABEL[l.source_type]}</span>{l.channel && <ChannelLabel channel={l.channel as AnalyticsChannel} className="text-[13px]" />}</td>
                  <td className="px-4 py-3">{l.persona ? <PersonaChip p={l.persona} /> : <span className="text-ink-3">Not scored</span>}</td>
                  <td className="px-4 py-3">{l.icp_score !== null ? <IcpBar v={l.icp_score} /> : <span className="text-ink-3">n/a</span>}</td>
                  <td className="px-4 py-3"><StagePill l={l} /></td>
                  <td className="px-4 py-3 tnum text-ink-2">{fmtDate(l.created_at)}</td>
                  <td className="px-4 py-3 text-right">{l.origin === "sample" ? <Badge variant="sample" /> : <Badge variant="live" />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <AnimatePresence>
        {sel && (
          <>
            <motion.div key="scrim" className="fixed inset-0 z-40 bg-black/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={base} onClick={() => setOpen(null)} />
            <motion.aside key="drawer" role="dialog" aria-label={`Lead: ${sel.name ?? sel.email}`}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[440px] overflow-y-auto border-l border-line bg-surface p-6 shadow-2"
              initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={base}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[20px] font-semibold text-ink">{sel.name ?? sel.email}</h2>
                  <p className="text-[14px] text-ink-3">{[sel.company, sel.email].filter(Boolean).join(" · ")}</p>
                </div>
                <Button variant="ghost" size="sm" aria-label="Close" onClick={() => setOpen(null)}><XIcon className="size-4" /></Button>
              </div>
              <dl className="mt-6 grid grid-cols-[120px_1fr] gap-x-3 gap-y-3 text-[14px]">
                <dt className="text-ink-3">Origin</dt><dd>{sel.origin === "sample" ? <Badge variant="sample" /> : <Badge variant="live" />}</dd>
                <dt className="text-ink-3">Source</dt><dd className="text-ink">{SOURCE_LABEL[sel.source_type]}{sel.channel ? ` via ${sel.channel}` : ""}</dd>
                <dt className="text-ink-3">Persona</dt><dd className="text-ink">{sel.persona ? personaLabel(sel.persona) : "Not scored"}</dd>
                <dt className="text-ink-3">ICP score</dt><dd>{sel.icp_score !== null ? <IcpBar v={sel.icp_score} /> : "n/a"}</dd>
                <dt className="text-ink-3">Stage</dt><dd><StagePill l={sel} /></dd>
                <dt className="text-ink-3">Campaign</dt><dd>{sel.campaign_id ? <Link href={`/campaigns/${sel.campaign_id}/plan`} className="text-ink underline underline-offset-2">{sel.campaign_title ?? "Open"}</Link> : "None"}</dd>
                {sel.code && <><dt className="text-ink-3">Tracking code</dt><dd className="font-mono text-ink-2">{sel.code}</dd></>}
                <dt className="text-ink-3">Received</dt><dd className="tnum text-ink-2">{fmtDate(sel.created_at)} IST</dd>
              </dl>
              {sel.message && <blockquote className="mt-6 rounded-lg border border-line bg-surface-2 p-4 text-[14.5px] text-ink">{sel.message}</blockquote>}
              <div className="mt-6 border-t border-line pt-4 text-[14px]">
                {sel.origin === "sample" ? (
                  <p className="text-ink-3">Sample lead: never sent to HubSpot.</p>
                ) : sel.deal_url ? (
                  <a href={sel.deal_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-ink underline underline-offset-2">Open the deal in HubSpot <ExternalLink className="size-3.5" /></a>
                ) : (
                  <div className="space-y-2">
                    <p className="text-danger">Not in HubSpot yet: the sync failed when the lead arrived.</p>
                    <Button size="sm" loading={busy === "retry"} disabled={!!busy} onClick={() => run("retry", { leadId: sel.id })}>Retry HubSpot sync</Button>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function PersonaChip({ p }: { p: string }) {
  return <span title={personaLabel(p)} className="inline-flex h-6 items-center rounded-md border border-line bg-surface-2 px-2 text-[12.5px] font-medium text-ink-2">Persona {p}</span>;
}

function IcpBar({ v }: { v: number }) {
  return (
    <span className="flex items-center gap-2" title={`ICP score ${v} of 100`}>
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-ink" style={{ width: `${v}%` }} /></span>
      <span className="tnum text-[13px] text-ink-2">{v}</span>
    </span>
  );
}

function StagePill({ l }: { l: LeadRow }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-line px-2.5 text-[12.5px] font-medium text-ink-2" title={l.hubspot_label ? `HubSpot: ${l.hubspot_label}` : undefined}>
      {l.hubspot_label ?? STAGE_LABEL[l.stage as LeadStage] ?? l.stage}
    </span>
  );
}
