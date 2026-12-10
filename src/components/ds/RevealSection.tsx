import type { ReactNode } from 'react';
import { Reveal } from '../../motion';

interface RevealSectionProps {
  children: ReactNode;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  delay?: number;
}

export function RevealSection({
  children,
  className = '',
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  delay = 0,
}: RevealSectionProps) {
  return (
    <Reveal
      as="section"
      variant="rise"
      id={id}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      delay={delay}
      className={className}
    >
      {children}
    </Reveal>
  );
}
