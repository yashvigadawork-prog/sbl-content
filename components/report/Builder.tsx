"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Mail, Printer, Check } from "lucide-react";
import { Button, Card, ErrorState, Segmented } from "@/components/ui";
import { postJSON, ApiError } from "@/lib/api-client";
import { AUDIENCE_LABEL, configToParams, SECTION_LABEL, SECTIONS, type Audience, type ReportConfig, type Section } from "@/lib/report/config";
import type { ReportData } from "@/lib/report/data";
import type { OriginFilter } from "@/types";

const ORIGIN_COOKIE = "sbl_origin"; // same cookie as the top-bar switch (lib/state.ts)
const label = "block text-[13px] font-medium text-ink-2 mb-1.5";
const field = "h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-[14px] text-ink";

/** Only the inputs PROMPT Stage 6 names. Every change re-renders the deck on the server through the URL. */
export function Builder({ d, campaigns, emailMode, stakeholderSet }: { d: ReportData; campaigns: { id: string; title: string }[]; emailMode: boolean; stakeholderSet: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"pptx" | "email" | null>(null);
  const [err, setErr] = useState<{ service: string; message: string } | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const c = d.config;

  function update(patch: Partial<ReportConfig>) {
    const q = configToParams({ ...c, ...patch });
    // Origin lives in the same cookie as the top-bar switch, so the two never disagree.
    if (patch.origin) document.cookie = `${ORIGIN_COOKIE}=${patch.origin}; path=/; max-age=31536000; samesite=lax`;
    q.delete("origin");
    if (emailMode) q.set("email", "1");
    setSent(null);
    start(() => router.replace(`/reports?${q}`, { scroll: false }));
  }
  const toggle = (s: Section) => update({ sections: c.sections.includes(s) ? c.sections.filter((x) => x !== s) : SECTIONS.filter((x) => x === s || c.sections.includes(x)) });

  async function pptx() {
    setBusy("pptx"); setErr(null);
    try {
      const res = await fetch(`/api/report/pptx?${configToParams(c)}`);
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${res.status}`);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = `sbl-report-${c.from}-to-${c.to}.pptx`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { setErr({ service: "PowerPoint export", message: String(e instanceof Error ? e.message : e) }); }
    finally { setBusy(null); }
  }
  async function email() {
    setBusy("email"); setErr(null); setSent(null);
    try {
      const r = await postJSON<{ subject: string }>("/api/report/email", Object.fromEntries(configToParams(c)));
      setSent(r.subject);
    } catch (e) { setErr(e instanceof ApiError ? { service: e.service, message: e.message } : { service: "App", message: String(e) }); }
    finally { setBusy(null); }
  }

  return (
    <Card className="p-5 space-y-5 print:hidden lg:sticky lg:top-24 self-start">
      <div>
        <span className={label}>Audience</span>
        <Segmented<Audience> size="sm" label="Audience" value={c.audience} onChange={(v) => update({ audience: v })}
          options={[{ value: "shubham", label: "Shubham", hint: AUDIENCE_LABEL.shubham }, { value: "team", label: "Marketing team", hint: "Adds the per-link slide" }]} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label><span className={label}>From</span><input type="date" className={field} value={c.from} max={c.to} onChange={(e) => e.target.value && update({ from: e.target.value })} /></label>
        <label><span className={label}>To</span><input type="date" className={field} value={c.to} min={c.from} onChange={(e) => e.target.value && update({ to: e.target.value })} /></label>
      </div>
      <label className="block">
        <span className={label}>Campaign</span>
        <select className={field} value={c.campaignId ?? ""} onChange={(e) => update({ campaignId: e.target.value || null })}>
          <option value="">All campaigns</option>
          {campaigns.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
      </label>
      <div>
        <span className={label}>Data</span>
        <Segmented<OriginFilter> size="sm" label="Data origin" value={c.origin} onChange={(v) => update({ origin: v })}
          options={[{ value: "live", label: "Live" }, { value: "sample", label: "Sample" }, { value: "all", label: "All" }]} />
      </div>
      <fieldset>
        <legend className={label}>Sections</legend>
        <ul className="space-y-1">
          {SECTIONS.map((s) => (
            <li key={s}>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1 text-[14px] text-ink hover:bg-surface-2">
                <input type="checkbox" className="size-4 accent-[var(--ink)]" checked={c.sections.includes(s)} onChange={() => toggle(s)} />
                {SECTION_LABEL[s]}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <p className="text-[13px] text-ink-3 min-h-5" aria-live="polite">{pending ? "Updating the deck…" : " "}</p>

      <div className="space-y-2 border-t border-line pt-4">
        <Button className="w-full" variant="secondary" onClick={() => window.print()}><Printer className="size-4" />Print / save as PDF</Button>
        <Button className="w-full" variant="secondary" loading={busy === "pptx"} disabled={!!busy} onClick={pptx}><Download className="size-4" />Download .pptx</Button>
        <Button className="w-full" loading={busy === "email"} disabled={!!busy || !stakeholderSet} onClick={email}><Mail className="size-4" />Email stakeholders</Button>
        <p className="text-[12.5px] text-ink-3">{stakeholderSet ? "Goes to the stakeholder inbox only (STAKEHOLDER_EMAIL_TO)." : "STAKEHOLDER_EMAIL_TO isn't set on this server."}</p>
        {sent && <p className="flex gap-1.5 text-[13.5px] text-ok" role="status"><Check className="mt-0.5 size-4 shrink-0" />Gmail accepted &ldquo;{sent}&rdquo; for the stakeholder inbox.</p>}
        {err && <ErrorState service={err.service} message={err.message} />}
      </div>
    </Card>
  );
}
