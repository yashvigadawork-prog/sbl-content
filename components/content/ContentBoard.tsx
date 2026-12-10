"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, ImagePlus, PencilLine, RefreshCw, X as XIcon, Sparkles, Clock, Hash, AlertTriangle } from "lucide-react";
import { Button, Card, ChannelLabel, CheckFlag, StatusChip, ErrorState, EmptyState, PipelineSteps, Badge } from "@/components/ui";
import type { PipelineStep } from "@/components/ui/PipelineSteps";
import { postJSON, ApiError } from "@/lib/api-client";
import { channelColor, ASSET_LABEL } from "@/lib/channels";
import { staggerParent, staggerChild, base, crossFade } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { ASSET_TO_ANALYTICS, type Asset, type AnalyticsChannel, type AssetChannel } from "@/types";
import type { CheckResult } from "@/lib/checks";
import { EmailPreview, LinkedInPreview, XPreview, SeoPreview, VideoPreview, AdsPreview } from "./previews";

const ORDER: AssetChannel[] = ["email_newsletter", "email_nurture_1", "email_nurture_2", "email_nurture_3", "email_sdr", "linkedin", "x_thread", "seo_blog_aeo", "short_video", "paid_ads"];
const GROUP_LABEL: Record<AnalyticsChannel, string> = { email: "Email", linkedin: "LinkedIn", x: "X", seo_blog_aeo: "SEO blog + AEO", short_video: "Short video", paid_ads: "Paid ads" };
const SOCIAL = new Set<AssetChannel>(["linkedin", "x_thread", "short_video", "paid_ads"]);

type Err = { service: string; message: string } | null;
const toErr = (e: unknown): Err => (e instanceof ApiError ? { service: e.service, message: e.message } : { service: "App", message: String(e) });

export function ContentBoard({ campaignId, assets, plannedChannels }: { campaignId: string; assets: Asset[]; plannedChannels: AssetChannel[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<AnalyticsChannel | "all">("all");
  const [steps, setSteps] = useState<PipelineStep[] | null>(null);
  const [err, setErr] = useState<Err>(null);
  const [bulk, setBulk] = useState<string | null>(null);

  const sorted = useMemo(() => [...assets].sort((a, b) => ORDER.indexOf(a.channel) - ORDER.indexOf(b.channel)), [assets]);
  const groups = useMemo(() => [...new Set(sorted.map((a) => ASSET_TO_ANALYTICS[a.channel]))], [sorted]);
  const shown = sorted.filter((a) => filter === "all" || ASSET_TO_ANALYTICS[a.channel] === filter);
  const live = assets.filter((a) => a.status !== "rejected");
  const approved = live.filter((a) => a.status !== "draft").length;

  async function generate(replace = false) {
    setErr(null);
    const hasEmail = plannedChannels.some((c) => c.startsWith("email_"));
    const hasSocial = plannedChannels.some((c) => !c.startsWith("email_"));
    const s: PipelineStep[] = [
      ...(hasEmail ? [{ id: "email", label: "Writing the emails (newsletter, nurture, SDR)", state: "running" as const }] : []),
      ...(hasSocial ? [{ id: "social", label: "Writing social, blog, video and ad assets", state: hasEmail ? ("pending" as const) : ("running" as const) }] : []),
      { id: "checks", label: "Checking formats and every number against the source", state: "pending" },
    ];
    setSteps(s);
    // The server runs the two LLM calls one after another; the steps advance on a timer as a guide, and the result decides the end state.
    const t = hasEmail && hasSocial ? setTimeout(() => setSteps((p) => p?.map((x) => (x.id === "email" ? { ...x, state: "done" } : x.id === "social" ? { ...x, state: "running" } : x)) ?? p), 25_000) : undefined;
    try {
      const r = await postJSON<{ created: number; failures: { group: string; error: string }[]; dropped: { channel: string; reason: string }[] }>("/api/generate", { campaignId, replace });
      clearTimeout(t);
      setSteps((p) => p?.map((x) => {
        const f = r.failures.find((f) => f.group === x.id);
        return f ? { ...x, state: "error", detail: f.error } : { ...x, state: "done", detail: x.id === "checks" ? `${r.created} assets written` : undefined };
      }) ?? p);
      if (r.failures.length) setErr({ service: "AI", message: `Part of the run failed: ${r.failures.map((f) => `${f.group}: ${f.error}`).join("; ")}. The rest was saved.` });
      router.refresh();
      setTimeout(() => setSteps(null), r.failures.length ? 8000 : 1200);
    } catch (e) {
      clearTimeout(t);
      setSteps((p) => p?.map((x) => (x.state === "running" ? { ...x, state: "error" } : x)) ?? p);
      setErr(toErr(e));
    }
  }

  async function approveAll() {
    setBulk("Approving…"); setErr(null);
    try {
      const r = await postJSON<{ approved: number; skipped: number }>("/api/assets/approve-all", { campaignId });
      setBulk(`Approved ${r.approved}. ${r.skipped ? `${r.skipped} left for review (a check failed or a number is unverified).` : ""}`);
      router.refresh();
    } catch (e) { setBulk(null); setErr(toErr(e)); }
  }

  if (!assets.length) {
    return (
      <div className="grid gap-4">
        {err && <ErrorState service={err.service} message={err.message} action={<Button onClick={() => generate()}>Try again</Button>} />}
        {steps ? (
          <Card className="p-6 max-w-xl"><PipelineSteps steps={steps} /></Card>
        ) : (
          <EmptyState
            icon={Sparkles}
            title="No assets yet"
            body={plannedChannels.length
              ? `This effort level writes ${plannedChannels.length} assets: ${plannedChannels.map((c) => ASSET_LABEL[c]).join(", ")}.`
              : "No generated channels are in the selected tier. Raise the effort level on the Plan step."}
            action={plannedChannels.length ? <Button variant="primary" size="lg" onClick={() => generate()}>Write the assets</Button> : undefined}
          />
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div role="radiogroup" aria-label="Channel filter" className="flex flex-wrap gap-1.5">
          {(["all", ...groups] as const).map((g) => {
            const active = filter === g;
            const col = g === "all" ? null : channelColor(g as AnalyticsChannel);
            return (
              <button key={g} type="button" role="radio" aria-checked={active} onClick={() => setFilter(g)}
                className={cn("inline-flex items-center gap-2 h-9 px-3 rounded-full border text-[14px] font-medium transition-colors",
                  active ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink-2 hover:text-ink")}>
                {col && <span className="size-2.5 rounded-full" style={{ background: col.color }} aria-hidden />}
                {g === "all" ? "All channels" : GROUP_LABEL[g as AnalyticsChannel]}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-[15px] text-ink-2"><span className="tnum font-semibold text-ink">{approved}</span> of <span className="tnum">{live.length}</span> approved</p>
          <Button onClick={approveAll} loading={bulk === "Approving…"}>Approve all that pass checks</Button>
          <Button variant="ghost" onClick={() => { if (confirm("Rewrite every draft? Approved and rejected drafts are replaced too; anything scheduled or sent is kept.")) generate(true); }}>Rewrite all</Button>
        </div>
      </div>
      {bulk && bulk !== "Approving…" && <p className="text-[14px] text-ink-2" role="status">{bulk}</p>}
      {err && <ErrorState service={err.service} message={err.message} />}
      {steps && <Card className="p-5 max-w-xl"><PipelineSteps steps={steps} /></Card>}

      <motion.div className="grid gap-5" variants={staggerParent(0.06)} initial="hidden" animate="show" key={filter}>
        {shown.map((a) => <AssetCard key={a.id} a={a} />)}
      </motion.div>
    </div>
  );
}

function Preview({ a }: { a: Asset }) {
  if (a.channel.startsWith("email_")) return <EmailPreview a={a} />;
  if (a.channel === "linkedin") return <LinkedInPreview a={a} />;
  if (a.channel === "x_thread") return <XPreview a={a} />;
  if (a.channel === "seo_blog_aeo") return <SeoPreview a={a} />;
  if (a.channel === "short_video") return <VideoPreview a={a} />;
  return <AdsPreview a={a} />;
}

function AssetCard({ a }: { a: Asset }) {
  const router = useRouter();
  const [mode, setMode] = useState<"view" | "edit" | "regen">("view");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<Err>(null);
  const [feedback, setFeedback] = useState("");
  const checks = (a.checks ?? []) as CheckResult[];
  const failing = checks.filter((c) => !c.ok);
  const locked = ["scheduled", "sent", "published"].includes(a.status);
  const col = channelColor(a.channel);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(action); setErr(null);
    try {
      await postJSON(`/api/assets/${a.id}`, { action, ...extra }, "PATCH");
      setMode("view"); setFeedback("");
      router.refresh();
    } catch (e) { setErr(toErr(e)); } finally { setBusy(null); }
  }
  async function makeImage() {
    setBusy("image"); setErr(null);
    try { await postJSON("/api/media/image", { assetId: a.id }); router.refresh(); } catch (e) { setErr(toErr(e)); } finally { setBusy(null); }
  }

  return (
    <motion.div variants={staggerChild} layout transition={base}>
      <Card accent={col.color} className={cn("overflow-hidden", a.status === "rejected" && "opacity-60")}>
        <div className="flex flex-wrap items-center gap-3 justify-between px-5 pt-4 pb-3 border-b border-line">
          <div className="flex items-center gap-3 min-w-0">
            <ChannelLabel channel={ASSET_TO_ANALYTICS[a.channel]} className="text-[16px]" />
            <span className="text-[14px] text-ink-3">{ASSET_LABEL[a.channel]}</span>
          </div>
          <div className="flex items-center gap-2">
            {a.unverified_claims?.length > 0 && <Badge variant="danger" title={a.unverified_claims.join(", ")}><AlertTriangle className="size-3.5" aria-hidden />{a.unverified_claims.length} unverified</Badge>}
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={a.status} variants={crossFade} initial="initial" animate="animate" exit="exit"><StatusChip status={a.status} /></motion.span>
            </AnimatePresence>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="p-5 min-w-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={mode === "edit" ? "edit" : `${a.id}-${a.body?.length ?? 0}-${a.hook ?? ""}`} variants={crossFade} initial="initial" animate="animate" exit="exit">
                {mode === "edit" ? <EditForm a={a} busy={busy === "edit"} onCancel={() => setMode("view")} onSave={(fields) => act("edit", { fields })} /> : <Preview a={a} />}
              </motion.div>
            </AnimatePresence>
            {mode === "regen" && (
              <div className="mt-4 grid gap-2 max-w-2xl">
                <label htmlFor={`fb-${a.id}`} className="text-[14px] font-medium text-ink">What should change?</label>
                <textarea id={`fb-${a.id}`} value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={3}
                  placeholder="For example: shorter hook, lead with the 30-a-day limit, less formal."
                  className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-[15px] text-ink focus:outline-none focus:border-ink" />
                <div className="flex gap-2">
                  <Button variant="primary" loading={busy === "regenerate"} disabled={!feedback.trim()} onClick={() => act("regenerate", { feedback })}>Rewrite with feedback</Button>
                  <Button variant="ghost" onClick={() => setMode("view")}>Cancel</Button>
                </div>
                <p className="text-[13px] text-ink-3">The last 3 versions are kept in the asset history.</p>
              </div>
            )}
            {err && <div className="mt-4"><ErrorState service={err.service} message={err.message} /></div>}
          </div>

          <aside className="border-t xl:border-t-0 xl:border-l border-line bg-surface-2 p-5 grid content-start gap-4">
            <div>
              <p className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-ink-3 mb-2">Checks</p>
              <ul className="grid gap-1.5">
                {checks.map((c) => <li key={c.id} title={c.detail}><CheckFlag ok={c.ok}>{c.label}{!c.ok && c.detail ? `: ${c.detail}` : ""}</CheckFlag></li>)}
                {a.unverified_claims?.map((n) => <li key={n}><CheckFlag ok={false}>Unverified claim: {n}</CheckFlag></li>)}
                {!checks.length && <li className="text-[13.5px] text-ink-3">No checks recorded.</li>}
              </ul>
            </div>
            {a.best_time && <p className="text-[14px] text-ink-2 flex gap-2"><Clock className="size-4 mt-0.5 shrink-0 text-ink-3" aria-hidden />{a.best_time}</p>}
            {a.hashtags?.length ? <p className="text-[14px] text-ink-2 flex gap-2"><Hash className="size-4 mt-0.5 shrink-0 text-ink-3" aria-hidden />{a.hashtags.join(" ")}</p> : null}
            {a.media?.length > 0 && (
              <div className="text-[13px] text-ink-3 grid gap-1">
                {a.media.map((m, i) => <p key={i}><span className="font-medium text-ink-2">Alt text:</span> {m.alt}</p>)}
              </div>
            )}
            {!locked && (
              <div className="grid gap-2 pt-1">
                {a.status !== "approved" ? (
                  <Button variant="primary" loading={busy === "approve"} onClick={() => act("approve")} title={failing.length ? "Some checks fail; you can still approve after reading them" : undefined}>
                    <Check className="size-4" aria-hidden />Approve
                  </Button>
                ) : (
                  <Button loading={busy === "unapprove"} onClick={() => act("unapprove")}>Move back to draft</Button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button size="sm" onClick={() => setMode(mode === "edit" ? "view" : "edit")}><PencilLine className="size-3.5" aria-hidden />Edit</Button>
                  <Button size="sm" onClick={() => setMode(mode === "regen" ? "view" : "regen")}><RefreshCw className="size-3.5" aria-hidden />Regenerate</Button>
                </div>
                {SOCIAL.has(a.channel) && (
                  <Button size="sm" variant="ghost" loading={busy === "image"} onClick={makeImage}><ImagePlus className="size-3.5" aria-hidden />Illustration (Pollinations)</Button>
                )}
                {a.status !== "rejected" && <Button size="sm" variant="ghost" loading={busy === "reject"} onClick={() => act("reject")}><XIcon className="size-3.5" aria-hidden />Reject</Button>}
              </div>
            )}
            {(a.meta.links as Record<string, string> | undefined)?.main_cta && (
              <p className="text-[13px] text-ink-3 break-all"><span className="font-medium text-ink-2">Tracking link:</span> {(a.meta.links as Record<string, string>).main_cta}</p>
            )}
          </aside>
        </div>
      </Card>
    </motion.div>
  );
}

type Field = { key: string; label: string; rows: number; max?: number };
function fieldsFor(a: Asset): Field[] {
  const f: Field[] = [];
  if (a.channel.startsWith("email_")) f.push({ key: "subject_0", label: "Subject line", rows: 1, max: 60 }, { key: "preview_text", label: "Preview text", rows: 2, max: 110 });
  if (a.channel === "seo_blog_aeo") f.push({ key: "title", label: "Title", rows: 1, max: 60 });
  if (a.hook !== null && !a.channel.startsWith("email_")) f.push({ key: "hook", label: "Hook", rows: 2 });
  if (a.body !== null) f.push({ key: "body", label: a.channel === "x_thread" ? "Thread (separate posts with a line of ---)" : a.channel === "short_video" ? "Script" : "Body", rows: 10 });
  if (a.caption !== null) f.push({ key: "caption", label: "Caption", rows: 3 });
  if (a.first_comment !== null) f.push({ key: "first_comment", label: "First comment", rows: 2 });
  if (a.hashtags !== null) f.push({ key: "hashtags", label: "Hashtags (space separated)", rows: 1 });
  if (a.alt_text !== null) f.push({ key: "alt_text", label: "Alt text", rows: 2, max: 125 });
  return f;
}

function EditForm({ a, busy, onSave, onCancel }: { a: Asset; busy: boolean; onSave: (f: Record<string, unknown>) => void; onCancel: () => void }) {
  const fields = fieldsFor(a);
  const initial = (k: string) =>
    k === "subject_0" ? a.subject_lines?.[0]?.text ?? "" : k === "hashtags" ? (a.hashtags ?? []).join(" ") : String((a as unknown as Record<string, unknown>)[k] ?? "");
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.key, initial(f.key)])));
  function save() {
    const out: Record<string, unknown> = {};
    for (const f of fields) {
      if (f.key === "subject_0") out.subject_lines = [{ text: v.subject_0, angle: a.subject_lines?.[0]?.angle ?? "edited" }, ...(a.subject_lines ?? []).slice(1)];
      else if (f.key === "hashtags") out.hashtags = v.hashtags.split(/\s+/).filter(Boolean).map((h) => (h.startsWith("#") ? h : `#${h}`));
      else out[f.key] = v[f.key];
    }
    onSave(out);
  }
  return (
    <div className="grid gap-3 max-w-3xl">
      {fields.map((f) => {
        const len = v[f.key]?.length ?? 0;
        return (
          <label key={f.key} className="grid gap-1">
            <span className="flex justify-between text-[14px] font-medium text-ink">{f.label}
              {f.max && <span className={cn("tnum text-[12.5px] font-normal", len > f.max ? "text-danger" : "text-ink-3")}>{len}/{f.max}</span>}
            </span>
            <textarea value={v[f.key]} rows={f.rows} onChange={(e) => setV({ ...v, [f.key]: e.target.value })}
              className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-[15px] leading-relaxed text-ink focus:outline-none focus:border-ink" />
          </label>
        );
      })}
      <div className="flex gap-2">
        <Button variant="primary" loading={busy} onClick={save}>Save changes</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
      <p className="text-[13px] text-ink-3">Saving re-runs the format and number checks.</p>
    </div>
  );
}
