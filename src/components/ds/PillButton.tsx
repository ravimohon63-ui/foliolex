import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'default' | 'primary';
  size?: 'md' | 'sm';
  active?: boolean;
  className?: string;
}

export function PillButton({
  children,
  variant = 'default',
  size = 'md',
  active = false,
  className = '',
  type = 'button',
  ...props
}: PillButtonProps) {
  const baseClass = size === 'sm' ? 'ds-pill-sm' : 'ds-pill-button';
  return (
    <button
      type={type}
      data-variant={variant === 'primary' ? 'primary' : undefined}
      data-active={active ? 'true' : undefined}
      className={`${baseClass} whitespace-nowrap shrink-0 ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
