"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui";
import { SlideFrame } from "./Slides";
import { slideList, TITLES } from "@/lib/report/slides";
import { EASE_OUT } from "@/lib/motion";
import type { ReportData } from "@/lib/report/data";

/** Live 16:9 preview: ← → / PageUp PageDown / Home End / Space; a print-only copy lays every slide on its own page. */
export function Deck({ d }: { d: ReportData }) {
  const slides = slideList(d);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const idx = Math.min(i, slides.length - 1);

  const go = useCallback((n: number) => {
    const next = Math.max(0, Math.min(slides.length - 1, n));
    setDir(next >= idx ? 1 : -1);
    setI(next);
  }, [slides.length, idx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, select, textarea, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const map: Record<string, number> = { ArrowRight: idx + 1, PageDown: idx + 1, " ": idx + 1, ArrowLeft: idx - 1, PageUp: idx - 1, Home: 0, End: slides.length - 1 };
      if (e.key in map) { e.preventDefault(); go(map[e.key]); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx, go, slides.length]);

  return (
    <>
      <div className="print:hidden space-y-4">
        <div ref={box} className="relative overflow-hidden rounded-xl border border-line shadow-2 bg-white [&:fullscreen]:rounded-none [&:fullscreen]:border-0 [&:fullscreen]:flex [&:fullscreen]:items-center [&:fullscreen]:bg-black"
          role="region" aria-roledescription="slide deck" aria-label={`Slide ${idx + 1} of ${slides.length}: ${TITLES[slides[idx]](d)}`}>
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.div
              key={slides[idx]}
              className="w-full"
              custom={dir}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 48 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -48 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
              <SlideFrame d={d} k={slides[idx]} n={idx + 1} total={slides.length} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Slides">
            {slides.map((s, n) => (
              <button key={s} role="tab" aria-selected={n === idx} aria-label={`Slide ${n + 1}: ${TITLES[s](d)}`} onClick={() => go(n)}
                className="relative h-2.5 rounded-full bg-line-strong transition-[width] duration-200" style={{ width: n === idx ? 28 : 10 }}>
                {n === idx && <motion.span layoutId="deck-dot" className="absolute inset-0 rounded-full bg-ink" transition={{ duration: 0.25, ease: EASE_OUT }} />}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[13.5px] text-ink-3 tnum mr-1">{idx + 1} / {slides.length} · use ← →</span>
            <Button size="sm" variant="ghost" aria-label="Previous slide" disabled={idx === 0} onClick={() => go(idx - 1)}><ChevronLeft className="size-4" /></Button>
            <Button size="sm" variant="ghost" aria-label="Next slide" disabled={idx === slides.length - 1} onClick={() => go(idx + 1)}><ChevronRight className="size-4" /></Button>
            <Button size="sm" variant="secondary" onClick={() => box.current?.requestFullscreen?.()}><Maximize2 className="size-4" />Present</Button>
          </div>
        </div>
      </div>

      {/* Print: every slide on its own 16:9 page (the page size is set by the Reports page). */}
      <div className="hidden print:block">
        {slides.map((s, n) => (
          <div key={s} style={{ breakAfter: n === slides.length - 1 ? "auto" : "page", breakInside: "avoid" }}>
            <SlideFrame d={d} k={s} n={n + 1} total={slides.length} />
          </div>
        ))}
      </div>
    </>
  );
}
