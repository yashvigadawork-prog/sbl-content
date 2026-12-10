"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { slow } from "@/lib/motion";

export const CAMPAIGN_STEPS = ["plan", "content", "calendar", "results"] as const;
export type CampaignStep = (typeof CAMPAIGN_STEPS)[number];
const LABEL: Record<CampaignStep, string> = { plan: "Plan", content: "Content", calendar: "Calendar", results: "Results" };

/** Plan → Content → Calendar → Results. Completed steps show a check; the bar fills to the current step. */
export function Stepper({ campaignId, current, completed = [] }: { campaignId: string; current: CampaignStep; completed?: CampaignStep[] }) {
  const idx = CAMPAIGN_STEPS.indexOf(current);
  return (
    <nav aria-label="Campaign steps" className="relative">
      <div className="absolute left-4 right-4 top-4 h-[2px] bg-line" aria-hidden />
      <motion.div
        className="absolute left-4 top-4 h-[2px] bg-ink origin-left"
        initial={false}
        animate={{ width: `calc((100% - 2rem) * ${idx / (CAMPAIGN_STEPS.length - 1)})` }}
        transition={slow}
        aria-hidden
      />
      <ol className="relative grid grid-cols-4">
        {CAMPAIGN_STEPS.map((s, i) => {
          const done = completed.includes(s) && s !== current;
          const active = s === current;
          return (
            <li key={s} className={cn("flex flex-col gap-1.5", i === 0 ? "items-start" : i === CAMPAIGN_STEPS.length - 1 ? "items-end" : "items-center")}>
              <Link
                href={`/campaigns/${campaignId}/${s}`}
                aria-current={active ? "step" : undefined}
                className="flex flex-col items-center gap-1.5 group"
              >
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full border-2 text-[13px] font-semibold tnum transition-colors",
                    active ? "bg-ink border-ink text-on-ink" : done ? "bg-surface border-ink text-ink" : "bg-surface border-line-strong text-ink-3 group-hover:border-ink-3",
                  )}
                >
                  {done ? <Check className="size-4" strokeWidth={2.5} aria-label="Completed" /> : i + 1}
                </span>
                <span className={cn("text-[14px] font-medium", active ? "text-ink" : "text-ink-3 group-hover:text-ink")}>{LABEL[s]}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
