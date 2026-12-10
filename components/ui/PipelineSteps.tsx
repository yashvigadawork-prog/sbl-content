"use client";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, X as XIcon, Circle } from "lucide-react";
import { cn } from "@/lib/cn";
import { fast } from "@/lib/motion";

export type StepState = "pending" | "running" | "done" | "error";
export interface PipelineStep { id: string; label: string; state: StepState; detail?: string }

/** Live step list for AI runs: spinner → check (DESIGN_SPEC §5). */
export function PipelineSteps({ steps, className }: { steps: PipelineStep[]; className?: string }) {
  return (
    <ol className={cn("flex flex-col gap-2.5", className)} aria-live="polite">
      {steps.map((s) => (
        <li key={s.id} className="flex items-start gap-3">
          <span className="mt-0.5 grid size-5 place-items-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={s.state} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={fast}>
                {s.state === "running" && <Loader2 className="size-4 animate-spin text-ink" aria-label="Running" />}
                {s.state === "done" && <Check className="size-4 text-ok" aria-label="Done" strokeWidth={2.5} />}
                {s.state === "error" && <XIcon className="size-4 text-danger" aria-label="Failed" strokeWidth={2.5} />}
                {s.state === "pending" && <Circle className="size-3.5 text-line-strong" aria-label="Waiting" />}
              </motion.span>
            </AnimatePresence>
          </span>
          <div className="min-w-0">
            <p className={cn("text-[15px] leading-snug", s.state === "pending" ? "text-ink-3" : "text-ink", s.state === "running" && "font-medium")}>{s.label}</p>
            {s.detail && <p className={cn("text-[13.5px]", s.state === "error" ? "text-danger" : "text-ink-3")}>{s.detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
