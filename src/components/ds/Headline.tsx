import type { ReactNode } from 'react';

interface HeadlineProps {
  children: ReactNode;
  className?: string;
}

export function Headline({ children, className = '' }: HeadlineProps) {
  return (
    <h1
      className={`ds-headline text-5xl sm:text-6xl md:text-7xl ${className}`.trim()}
    >
      {children}
    </h1>
  );
}
