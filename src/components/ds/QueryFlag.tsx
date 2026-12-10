interface QueryFlagProps {
  label?: string;
  className?: string;
}

export function QueryFlag({
  label = 'Sources disagree',
  className = '',
}: QueryFlagProps) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 rounded-[var(--r-1)] border-[1.5px] border-[var(--clay)] bg-[var(--clay-soft)] px-2 text-[var(--clay)] ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className="inline-flex h-4 items-center border-r border-[var(--clay)]/40 pr-1.5 ds-mono text-[10px] font-bold tracking-[0.06em]"
      >
        AU?
      </span>
      <span className="ds-mono text-[10px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap">
        {label}
      </span>
    </span>
  );
}
