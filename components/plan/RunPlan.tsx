"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, ErrorState, PipelineSteps, type PipelineStep } from "@/components/ui";
import { postJSON, ApiError } from "@/lib/api-client";

/** Shown when a campaign exists but its analysis or scores are missing (e.g. an earlier AI failure). */
export function RunPlan({ campaignId, needsAnalysis }: { campaignId: string; needsAnalysis?: boolean }) {
  const router = useRouter();
  const [steps, setSteps] = useState<PipelineStep[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  async function run() {
    setError(null);
    const s: PipelineStep[] = [
      ...(needsAnalysis ? [{ id: "analyse", label: "Analysing the content", state: "running" as const }] : []),
      { id: "plan", label: "Scoring 8 channels on 6 factors", state: needsAnalysis ? "pending" : "running" },
    ];
    setSteps(s);
    const set = (id: string, state: PipelineStep["state"], detail?: string) => setSteps((x) => x?.map((y) => (y.id === id ? { ...y, state, detail } : y)) ?? null);
    try {
      if (needsAnalysis) { await postJSON("/api/analyse", { campaignId }); set("analyse", "done"); set("plan", "running"); }
      await postJSON("/api/plan", { campaignId });
      set("plan", "done");
      router.refresh();
    } catch (e) {
      const err = e as ApiError;
      setError(err);
      setSteps((x) => x?.map((y) => (y.state === "running" ? { ...y, state: "error", detail: err.message } : y)) ?? null);
    }
  }

  return (
    <Card className="p-6 flex flex-col gap-5 max-w-2xl">
      <div>
        <h2 className="text-[20px] font-semibold text-ink">{needsAnalysis ? "This campaign hasn't been analysed yet" : "No channel plan yet"}</h2>
        <p className="text-[15px] text-ink-2 mt-1">The earlier run stopped before finishing. Run it again; nothing is filled in until the AI answers.</p>
      </div>
      {steps && <PipelineSteps steps={steps} />}
      {error && <ErrorState service={error.service} message={error.message} />}
      <div><Button variant="primary" onClick={run} loading={!!steps && !error && steps.some((s) => s.state === "running")}>{needsAnalysis ? "Analyse and plan" : "Score channels"}</Button></div>
    </Card>
  );
}
