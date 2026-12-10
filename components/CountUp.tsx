"use client";
import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

/** Counts up to `value` on mount and when it changes (DESIGN_SPEC §5). */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString("en-GB"), duration = 0.6 }: {
  value: number; format?: (n: number) => string; duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) { el.textContent = format(value); return; }
    const c = animate(from.current, value, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => { el.textContent = format(v); } });
    from.current = value;
    return () => c.stop();
  }, [value, reduce, duration, format]);
  return <span ref={ref} className="tnum">{format(reduce ? value : 0)}</span>;
}
