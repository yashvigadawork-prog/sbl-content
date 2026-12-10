import type { Transition, Variants } from "motion/react";

/** 150–300ms, ease-out, nothing bouncy (DESIGN_SPEC §5). */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const fast: Transition = { duration: 0.15, ease: EASE_OUT };
export const base: Transition = { duration: 0.22, ease: EASE_OUT };
export const slow: Transition = { duration: 0.3, ease: EASE_OUT };
/** Calendar drag snap: a spring that settles without overshoot. */
export const snap: Transition = { type: "spring", stiffness: 520, damping: 42 };

export const pageEnter: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: base },
};

export const staggerParent = (stagger = 0.05): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger } },
});

export const staggerChild: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: base },
};

export const crossFade: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: base },
  exit: { opacity: 0, transition: fast },
};
