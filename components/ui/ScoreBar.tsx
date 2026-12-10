"use client";
import { motion, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/motion";

/** One factor score 0–100. Fills from 0 with a stagger `index`; hovering explains the factor. */
export function ScoreBar({ label, value, color, explain, index = 0, noData }: {
  label: string; value: number; color: string; explain?: string; index?: number; noData?: boolean;
}) {
  const reduce = useReducedMotion();
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="group grid grid-cols-[7.5rem_1fr_2.25rem] items-center gap-3" title={explain}>
      <span className="text-[13.5px] text-ink-2 truncate">{label}</span>
      {noData ? (
        <span className="text-[13px] text-ink-3 italic whitespace-nowrap" title="No history or cost rows yet, so this factor counts as 50 in the total">no data yet</span>
      ) : (
      <div className="relative h-2 rounded-full bg-sunken overflow-hidden">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ background: noData ? "var(--line-strong)" : color }}
          initial={{ width: reduce ? `${v}%` : 0 }}
          animate={{ width: `${v}%` }}
          transition={{ duration: 0.3, ease: EASE_OUT, delay: reduce ? 0 : index * 0.045 }}
        />
      </div>
      )}
      <span className="text-[13.5px] text-right font-medium tnum text-ink">{noData ? "—" : v}</span>
    </div>
  );
}
