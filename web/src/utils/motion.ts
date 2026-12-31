import type { Transition } from 'motion/react';

/**
 * Restrained, critically-damped motion presets tailored for a quiet, tactile minimalist UI.
 * All animations prioritize GPU-composited properties (transform, opacity).
 */

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 38,
  mass: 0.7,
};

export const SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 34,
  mass: 0.85,
};

export const EASE_QUIET: Transition = {
  duration: 0.16,
  ease: [0.22, 1, 0.36, 1],
};

export const EASE_BACKDROP: Transition = {
  duration: 0.15,
  ease: 'easeOut',
};

export const TAB_VARIANTS = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
};

export const MODAL_PANEL_VARIANTS = {
  initial: { opacity: 0, y: 14, scale: 0.985 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 10, scale: 0.985 },
};

export const CHECK_POP = {
  initial: { scale: 0.55, opacity: 0 },
  animate: { scale: 1, opacity: 1 },
  exit: { scale: 0.55, opacity: 0 },
};
