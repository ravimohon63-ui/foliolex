import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  className?: string;
}

export function PillButton({
  children,
  className = '',
  type = 'button',
  ...props
}: PillButtonProps) {
  return (
    <button
      type={type}
      className={`ds-pill-button whitespace-nowrap shrink-0 ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
