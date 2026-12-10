export const MOTION_DURATIONS_MS = {
  d120: 120,
  d200: 200,
  d320: 320,
  d520: 520,
  d800: 800,
  d1200: 1200,
} as const;

export const MOTION_DURATIONS_S = {
  d120: 0.12,
  d200: 0.2,
  d320: 0.32,
  d520: 0.52,
  d800: 0.8,
  d1200: 1.2,
} as const;

export const MOTION_EASE_ARRAY = {
  out: [0.16, 1, 0.3, 1] as const,
  inOut: [0.65, 0, 0.35, 1] as const,
  press: [0.7, 0, 0.2, 1] as const,
};

export const MOTION_EASE_CSS = {
  out: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  press: 'cubic-bezier(0.7, 0, 0.2, 1)',
} as const;

export const MOTION_SPRINGS = {
  snap: { type: 'spring' as const, stiffness: 420, damping: 34 },
  stamp: { type: 'spring' as const, stiffness: 520, damping: 25, mass: 0.9 },
  press: { type: 'spring' as const, stiffness: 380, damping: 32 },
  settle: { type: 'spring' as const, stiffness: 260, damping: 30 },
  pour: { type: 'spring' as const, stiffness: 120, damping: 16, mass: 1.2 },
  soft: { type: 'spring' as const, stiffness: 90, damping: 20 },
};
