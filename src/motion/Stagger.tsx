import type { ReactNode } from 'react';
import { Reveal, type RevealVariant } from './Reveal';

interface StaggerProps {
  /** Semantic group index (e.g. 0 = sentence, 1 = mark, 2 = slip), not raw loop index */
  group: number;
  stepSec?: number;
  maxDelaySec?: number;
  variant?: RevealVariant;
  inView?: boolean;
  className?: string;
  children: ReactNode;
}

export function Stagger({
  group,
  stepSec = 0.09,
  maxDelaySec = 0.36,
  variant = 'rise',
  inView = true,
  className = '',
  children,
}: StaggerProps) {
  const clampedDelay = Math.min(maxDelaySec, Math.max(0, group) * stepSec);
  return (
    <Reveal
      variant={variant}
      delay={clampedDelay}
      inView={inView}
      className={className}
    >
      {children}
    </Reveal>
  );
}
