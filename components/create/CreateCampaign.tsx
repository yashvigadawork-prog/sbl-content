"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Link2, Sparkles, ExternalLink, RotateCcw } from "lucide-react";
import { Button, Card, Segmented, PipelineSteps, ErrorState, SkeletonCard, type PipelineStep } from "@/components/ui";
import { PERSONA_OPTIONS, OBJECTIVE_OPTIONS, EFFORT_OPTIONS, EXAMPLE_SOURCES, personaLabel, type PersonaKey } from "@/lib/ui-options";
import { postJSON, ApiError } from "@/lib/api-client";
import { base, staggerChild, staggerParent } from "@/lib/motion";
import type { EffortTier } from "@/types";

interface IdeaCard {
  id: string; title: string; angle: string; why_now: string; persona: string;
  sources: { title: string; url: string; source: string; date: string }[];
}
interface Failure { service: string; message: string; campaignId?: string; stage: "analyse" | "plan" }

const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

export function CreateCampaign() {
  const router = useRouter();
  const params = useSearchParams();
  const [source, setSource] = useState("");
  const [persona, setPersona] = useState<PersonaKey>("A");
  const [objective, setObjective] = useState<string>("trial sign-ups");
  const [effort, setEffort] = useState<EffortTier>("standard");
  const [steps, setSteps] = useState<PipelineStep[] | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

  const [ideas, setIdeas] = useState<IdeaCard[] | null>(null);
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [ideasError, setIdeasError] = useState<{ service: string; message: string } | null>(null);
  const [signalInfo, setSignalInfo] = useState<string | null>(null);
  const inspireRef = useRef<HTMLDivElement>(null);
  const autoInspired = useRef(false);

  const trimmed = source.trim();
  const sourceKind = !trimmed ? null : isUrl(trimmed) ? "url" : "text";

  async function inspire() {
    setIdeasLoading(true);
    setIdeasError(null);
    try {
      const r = await postJSON<{ ideas: IdeaCard[]; signalCount: number; feeds: { domain: string; ok: boolean }[] }>("/api/ideas", {});
      setIdeas(r.ideas);
      const okFeeds = r.feeds.filter((f) => f.ok).length;
      setSignalInfo(`From ${r.signalCount} live signals: Hacker News and ${okFeeds} competitor feed${okFeeds === 1 ? "" : "s"}`);
    } catch (e) {
      const err = e as ApiError;
      setIdeasError({ service: err.service ?? "Trend sources", message: err.message });
    } finally {
      setIdeasLoading(false);
    }
  }

  useEffect(() => {
    if (params.get("inspire") && !autoInspired.current) {
      autoInspired.current = true;
      inspireRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      void inspire();
    }
  }, [params]);

  function setStep(id: string, state: PipelineStep["state"], detail?: string) {
    setSteps((s) => s?.map((x) => (x.id === id ? { ...x, state, detail } : x)) ?? null);
  }

  async function run(input: { idea_id?: string; campaignId?: string; fromStage?: "analyse" | "plan" }) {
    setFailure(null);
    const startAt = input.fromStage ?? "analyse";
    setSteps([
      { id: "analyse", label: input.idea_id ? "Turning the idea into a brief" : sourceKind === "url" ? "Reading the page and analysing it" : "Analysing the content", state: startAt === "analyse" ? "running" : "done" },
      { id: "plan", label: "Scoring 8 channels on 6 factors", state: startAt === "plan" ? "running" : "pending" },
      { id: "open", label: "Opening the plan", state: "pending" },
    ]);
    let campaignId = input.campaignId;
    if (startAt === "analyse") {
      try {
        const body = campaignId
          ? { campaignId }
          : { ...(input.idea_id ? { idea_id: input.idea_id } : sourceKind === "url" ? { source_url: trimmed } : { source_text: trimmed }), persona, objective, effort_tier: effort };
        const r = await postJSON<{ campaignId: string; provider: string }>("/api/analyse", body);
        campaignId = r.campaignId;
        setStep("analyse", "done", `Analysed with ${r.provider === "groq" ? "Groq (Gemini fallback)" : "Gemini"}`);
        setStep("plan", "running");
      } catch (e) {
        const err = e as ApiError;
        setStep("analyse", "error", err.message);
        setFailure({ service: err.service, message: err.message, campaignId: (err.body?.campaignId as string) ?? campaignId, stage: "analyse" });
        return;
      }
    }
    try {
      await postJSON("/api/plan", { campaignId });
      setStep("plan", "done");
      setStep("open", "running");
      router.push(`/campaigns/${campaignId}/plan`);
    } catch (e) {
      const err = e as ApiError;
      setStep("plan", "error", err.message);
      setFailure({ service: err.service, message: err.message, campaignId, stage: "plan" });
    }
  }

  const busy = steps !== null && !failure;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_25rem] gap-8 items-start">
      <Card className="p-6 lg:p-8">
        <AnimatePresence mode="wait" initial={false}>
          {steps ? (
            <motion.div key="run" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: base }} exit={{ opacity: 0 }} className="flex flex-col gap-6 min-h-[22rem]">
              <div>
                <h2 className="text-[22px] font-semibold text-ink">Building the plan</h2>
                <p className="text-[15px] text-ink-2 mt-1">AI calls run one after another to stay inside free-tier limits.</p>
              </div>
              <PipelineSteps steps={steps} />
              <div className="grid grid-cols-3 gap-3 mt-2" aria-hidden>
                <SkeletonCard lines={4} /><SkeletonCard lines={4} /><SkeletonCard lines={4} />
              </div>
              {failure && (
                <ErrorState
                  service={failure.service}
                  message={failure.message}
                  action={
                    <div className="flex gap-2">
                      <Button size="sm" variant="primary" onClick={() => run({ campaignId: failure.campaignId, fromStage: failure.campaignId ? failure.stage : "analyse" })}>
                        <RotateCcw className="size-3.5" aria-hidden /> Try again
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setSteps(null); setFailure(null); }}>Edit input</Button>
                    </div>
                  }
                />
              )}
            </motion.div>
          ) : (
            <motion.form
              key="form"
              initial={false}
              exit={{ opacity: 0, y: -8, transition: base }}
              onSubmit={(e) => { e.preventDefault(); if (sourceKind) void run({}); }}
              className="flex flex-col gap-7"
            >
              <div>
                <label htmlFor="source" className="block text-[22px] font-semibold text-ink">What are we distributing?</label>
                <p className="text-[15px] text-ink-2 mt-1">Paste a guide, case study or post, or a link to one.</p>
                <div className="relative mt-4">
                  <textarea
                    id="source"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    rows={7}
                    placeholder="https://sbl.so/… or paste the full text"
                    className="w-full resize-y rounded-xl border border-line-strong bg-surface-2 px-4 py-3.5 text-[16px] leading-relaxed text-ink placeholder:text-ink-3 focus:bg-surface focus:outline-none focus:border-ink transition-colors"
                  />
                  {sourceKind && (
                    <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-md bg-sunken px-2 py-1 text-[13px] text-ink-2">
                      {sourceKind === "url" ? <><Link2 className="size-3.5" aria-hidden /> Link · we&apos;ll read the page</> : <>{trimmed.split(/\s+/).length.toLocaleString("en-GB")} words</>}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className="text-[14px] text-ink-3 mr-1">Try an SBL.so guide:</span>
                  {EXAMPLE_SOURCES.map((ex) => (
                    <button
                      key={ex.url}
                      type="button"
                      onClick={() => setSource(ex.url)}
                      className="h-8 px-3 rounded-full border border-line-strong bg-surface text-[14px] text-ink-2 hover:text-ink hover:border-ink-3 transition-colors"
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-5">
                <Field label="Who is it for?" hint={PERSONA_OPTIONS.find((p) => p.value === persona)?.hint}>
                  <Segmented<PersonaKey> label="Persona" value={persona} onChange={setPersona} options={PERSONA_OPTIONS.map((p) => ({ ...p }))} className="flex-wrap" />
                </Field>
                <div className="flex flex-wrap gap-x-8 gap-y-5">
                  <Field label="Objective">
                    <Segmented<string> label="Objective" value={objective} onChange={setObjective} options={OBJECTIVE_OPTIONS.map((o) => ({ ...o }))} />
                  </Field>
                  <Field label="Effort" hint={EFFORT_OPTIONS.find((o) => o.value === effort)?.hint}>
                    <Segmented<EffortTier> label="Effort" value={effort} onChange={setEffort} options={EFFORT_OPTIONS.map((o) => ({ ...o }))} />
                  </Field>
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <Button type="submit" variant="primary" size="lg" disabled={!sourceKind || busy}>Analyse and plan channels</Button>
                <span className="text-[14px] text-ink-3">Sender: Shubham · 2 AI calls</span>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </Card>

      <div ref={inspireRef} id="inspire" className="flex flex-col gap-4 scroll-mt-24">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[19px] font-semibold text-ink">Inspire me</h2>
            <p className="text-[14px] text-ink-2 mt-0.5">Five ideas from live signals: Hacker News and competitor blogs.</p>
          </div>
          <Button variant={ideas ? "ghost" : "primary"} size="sm" onClick={inspire} loading={ideasLoading} disabled={busy}>
            <Sparkles className="size-3.5" aria-hidden />{ideas ? "Refresh" : "Inspire me"}
          </Button>
        </div>
        {ideasError && <ErrorState service={ideasError.service} message={ideasError.message} action={<Button size="sm" onClick={inspire}>Retry</Button>} />}
        {ideasLoading && !ideas && <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <SkeletonCard key={i} lines={3} />)}</div>}
        {!ideas && !ideasLoading && !ideasError && (
          <p className="rounded-xl border border-dashed border-line-strong bg-surface-2 px-5 py-6 text-[14.5px] text-ink-2">
            Pulls what people are discussing right now about LinkedIn automation, cold email and AI SDRs, and turns it into ideas SBL.so can credibly write about. Each idea links its sources.
          </p>
        )}
        {signalInfo && ideas && <p className="text-[13px] text-ink-3 -mt-1">{signalInfo} <span className="inline-block align-middle ml-1"><LiveTag /></span></p>}
        {ideas && (
          <motion.ul variants={staggerParent(0.06)} initial="hidden" animate="show" className="flex flex-col gap-3">
            {ideas.map((idea) => (
              <motion.li key={idea.id} variants={staggerChild}>
                <Card className="p-4 hover:border-line-strong transition-colors">
                  <p className="text-[15.5px] font-semibold text-ink leading-snug text-balance">{idea.title}</p>
                  <p className="text-[14px] text-ink-2 mt-1.5">{idea.angle}</p>
                  <p className="text-[13.5px] text-ink-3 mt-2"><span className="font-medium text-ink-2">Why now:</span> {idea.why_now}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    {idea.sources.slice(0, 3).map((s) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noreferrer" title={s.title}
                        className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-sunken text-[12.5px] text-ink-2 hover:text-ink">
                        {s.source === "hn" || host(s.url).includes("ycombinator") ? "Hacker News" : host(s.url)}
                        <ExternalLink className="size-3" aria-hidden />
                      </a>
                    ))}
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-line">
                    <span className="text-[13px] text-ink-3">For {personaLabel(idea.persona?.match(/\b([A-E])\b/)?.[1] ?? idea.persona)}</span>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => run({ idea_id: idea.id })}>Use this idea</Button>
                  </div>
                </Card>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[14.5px] font-semibold text-ink">{label}{hint && <span className="font-normal text-ink-3"> · {hint}</span>}</span>
      {children}
    </div>
  );
}

function LiveTag() {
  return (
    <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded bg-ink text-on-ink text-[11.5px] font-medium">
      <span className="live-dot size-1.5 rounded-full bg-on-ink" aria-hidden />Live
    </span>
  );
}
