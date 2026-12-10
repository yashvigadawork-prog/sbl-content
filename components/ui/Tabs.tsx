"use client";
import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { base } from "@/lib/motion";

export interface TabItem<T extends string> { value: T; label: React.ReactNode; count?: number }

export function Tabs<T extends string>({ items, value, onChange, className }: {
  items: TabItem<T>[]; value: T; onChange: (v: T) => void; className?: string;
}) {
  const id = useId();
  return (
    <div role="tablist" className={cn("flex gap-1 border-b border-line", className)}>
      {items.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={cn("relative h-11 px-3 text-[15px] font-medium transition-colors", active ? "text-ink" : "text-ink-3 hover:text-ink")}
          >
            <span className="inline-flex items-center gap-2">
              {t.label}
              {t.count !== undefined && <span className="tnum text-[13px] text-ink-3">{t.count}</span>}
            </span>
            {active && <motion.span layoutId={`tab-${id}`} transition={base} className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-ink" />}
          </button>
        );
      })}
    </div>
  );
}
