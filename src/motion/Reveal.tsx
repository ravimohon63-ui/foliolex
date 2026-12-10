import type { ReactNode } from 'react';
import { m } from 'motion/react';
import { useMotionOk } from './hooks';
import { MOTION_DURATIONS_S, MOTION_EASE_ARRAY } from './tokens';

export type RevealVariant = 'rise' | 'unmask' | 'typeset' | 'underline';

interface RevealProps {
  children: ReactNode;
  variant?: RevealVariant;
  delay?: number;
  inView?: boolean;
  className?: string;
  as?: 'div' | 'section' | 'span' | 'header';
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

export function Reveal({
  children,
  variant = 'rise',
  delay = 0,
  inView = true,
  className = '',
  as = 'div',
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: RevealProps) {
  const motionOk = useMotionOk();
  const Component = m[as];

  if (!motionOk) {
    return (
      <Component
        id={id}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: MOTION_DURATIONS_S.d120 }}
        className={className}
      >
        {children}
      </Component>
    );
  }

  const initialByVariant = {
    rise: { opacity: 0, y: 24 },
    unmask: { clipPath: 'inset(100% 0% 0% 0%)', opacity: 0.99 },
    typeset: { opacity: 0, y: 1 },
    underline: { scaleX: 0, originX: 0 },
  }[variant];

  const targetByVariant = {
    rise: { opacity: 1, y: 0 },
    unmask: { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 },
    typeset: { opacity: 1, y: 0 },
    underline: { scaleX: 1, originX: 0 },
  }[variant];

  const duration =
    variant === 'typeset'
      ? MOTION_DURATIONS_S.d200
      : variant === 'unmask'
        ? MOTION_DURATIONS_S.d320
        : MOTION_DURATIONS_S.d520;

  return (
    <Component
      id={id}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      initial={initialByVariant}
      animate={inView ? undefined : targetByVariant}
      whileInView={inView ? targetByVariant : undefined}
      viewport={inView ? { once: true, amount: 'some', margin: '0px 0px -28px 0px' } : undefined}
      transition={{
        duration,
        delay,
        ease: variant === 'typeset' ? MOTION_EASE_ARRAY.press : MOTION_EASE_ARRAY.out,
      }}
      className={className}
    >
      {children}
    </Component>
  );
}
