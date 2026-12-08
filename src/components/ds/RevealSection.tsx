import type { ReactNode } from 'react';
import { m, useReducedMotion } from 'motion/react';

interface RevealSectionProps {
  children: ReactNode;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  delay?: number;
}

/**
 * Editorial section wrapper that fades and lifts into view once on scroll.
 * Completely disabled when `prefers-reduced-motion: reduce` is active.
 */
export function RevealSection({
  children,
  className = '',
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  delay = 0,
}: RevealSectionProps) {
  const prefersReduced = useReducedMotion();

  return (
    <m.section
      id={id}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      initial={prefersReduced ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some', margin: '0px 0px -36px 0px' }}
      transition={
        prefersReduced
          ? { duration: 0 }
          : { duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }
      }
      className={className}
    >
      {children}
    </m.section>
  );
}
