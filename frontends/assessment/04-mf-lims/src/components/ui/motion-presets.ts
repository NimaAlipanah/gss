import type { Transition, Variants } from "motion/react";

/**
 * LIMS motion presets — Precision Ops (subtle, no glow / confetti).
 * Durations match CSS vars in globals.css (--motion-*).
 */
export const MOTION_MS = {
  hover: 165,
  enter: 220,
  tap: 150,
  modal: 220,
  toastIn: 200,
  toastOut: 160,
  chart: 400,
} as const;

export const ENTER_Y = 6;
export const TAP_SCALE = 0.98;

const easeOut = [0.16, 1, 0.3, 1] as const;

export const hoverTransition: Transition = {
  duration: MOTION_MS.hover / 1000,
  ease: easeOut,
};

export const enterTransition: Transition = {
  duration: MOTION_MS.enter / 1000,
  ease: easeOut,
};

export const tapTransition: Transition = {
  duration: MOTION_MS.tap / 1000,
  ease: "easeOut",
};

export const modalTransition: Transition = {
  duration: MOTION_MS.modal / 1000,
  ease: easeOut,
};

export const toastInTransition: Transition = {
  duration: MOTION_MS.toastIn / 1000,
  ease: easeOut,
};

export const toastOutTransition: Transition = {
  duration: MOTION_MS.toastOut / 1000,
  ease: "easeIn",
};

export const chartTransition: Transition = {
  duration: MOTION_MS.chart / 1000,
  ease: easeOut,
};

/** Fade + slight rise for page sections / lists */
export const enterFadeUp = {
  initial: { opacity: 0, y: ENTER_Y },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: ENTER_Y / 2 },
  transition: enterTransition,
} as const;

export const enterFadeUpVariants: Variants = {
  hidden: { opacity: 0, y: ENTER_Y },
  show: { opacity: 1, y: 0, transition: enterTransition },
  exit: { opacity: 0, y: ENTER_Y / 2, transition: { duration: MOTION_MS.tap / 1000 } },
};

/** Press feedback — whileTap={{ scale: TAP_SCALE }} */
export const tapPress = {
  whileTap: { scale: TAP_SCALE },
  transition: tapTransition,
} as const;

/** Soft hover lift for interactive surfaces (pair with CSS shadow) */
export const hoverLift = {
  whileHover: { y: -1 },
  transition: hoverTransition,
} as const;

/** Modal / dialog panel */
export const modalMotion = {
  initial: { opacity: 0, y: ENTER_Y, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: ENTER_Y / 2, scale: 0.98 },
  transition: modalTransition,
} as const;

export const modalOverlayMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: modalTransition,
} as const;

/** Toast enter 200ms / exit 160ms */
export const toastMotion = {
  initial: { opacity: 0, y: ENTER_Y, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1, transition: toastInTransition },
  exit: { opacity: 0, y: 4, scale: 0.98, transition: toastOutTransition },
} as const;

/** Chart series / draw */
export const chartMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: chartTransition,
} as const;

/** Stagger children for KPI grids (subtle) */
export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};
