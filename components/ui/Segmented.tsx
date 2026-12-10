"use client";
import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { base } from "@/lib/motion";

export interface SegOption<T extends string> { value: T; label: React.ReactNode; hint?: string }

/** Segmented control (DESIGN_SPEC §6: choices are segmented controls, not dropdowns). */
export function Segmented<T extends string>({ options, value, onChange, label, size = "md", className }: {
  options: SegOption<T>[]; value: T; onChange: (v: T) => void; label: string; size?: "sm" | "md"; className?: string;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex p-1 rounded-lg bg-sunken border border-line", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.hint}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative rounded-md font-medium transition-colors duration-150",
              size === "sm" ? "h-7 px-2.5 text-[13.5px]" : "h-9 px-3.5 text-[14.5px]",
              active ? "text-ink" : "text-ink-3 hover:text-ink",
            )}
          >
            {active && (
              <motion.span layoutId={`seg-${id}`} transition={base} className="absolute inset-0 rounded-md bg-surface shadow-1 border border-line" />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
