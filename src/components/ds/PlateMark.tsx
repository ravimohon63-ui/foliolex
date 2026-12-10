interface PlateMarkProps {
  label?: string;
  cropMarks?: boolean;
  className?: string;
}

export function PlateMark({
  label = 'ED. 001',
  cropMarks = false,
  className = '',
}: PlateMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center gap-1.5 ds-mono text-[10px] font-semibold tracking-[0.14em] uppercase text-[var(--ink-3)] select-none ${className}`.trim()}
    >
      {cropMarks && (
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M0 4H4V0M6 10V6H10" stroke="currentColor" strokeWidth="1.25" />
        </svg>
      )}
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.15" />
        <line x1="7" y1="0.5" x2="7" y2="13.5" stroke="currentColor" strokeWidth="1.15" />
        <line x1="0.5" y1="7" x2="13.5" y2="7" stroke="currentColor" strokeWidth="1.15" />
        <circle cx="8" cy="6" r="1.4" fill="var(--plate)" />
      </svg>
      <span>{label}</span>
    </span>
  );
}
