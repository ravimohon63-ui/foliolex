interface PlateMarkProps {
  label?: string;
  className?: string;
}

export function PlateMark({ label = 'ED. 001', className = '' }: PlateMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center gap-1.5 ds-mono text-[10px] font-semibold tracking-[0.14em] uppercase text-[var(--ink-3)] select-none ${className}`.trim()}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1" />
        <line x1="7" y1="0.5" x2="7" y2="13.5" stroke="currentColor" strokeWidth="1" />
        <line x1="0.5" y1="7" x2="13.5" y2="7" stroke="currentColor" strokeWidth="1" />
        <circle cx="8" cy="6" r="1.3" fill="var(--orange)" />
      </svg>
      <span>{label}</span>
    </span>
  );
}
