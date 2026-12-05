interface ScrollHintProps {
  onClick?: () => void;
  label?: string;
  className?: string;
}

export function ScrollHint({
  onClick,
  label = 'Scroll for more',
  className = '',
}: ScrollHintProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex flex-col items-center gap-1.5 py-2 px-3 cursor-pointer text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--orange)] rounded-full ${className}`.trim()}
    >
      <span className="ds-label text-[11px] leading-none tracking-[-0.01em] whitespace-nowrap">
        {label}
      </span>
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        className="transition-transform duration-150 group-hover:translate-y-0.5"
      >
        <circle cx="9" cy="4" r="2" fill="var(--orange)" stroke="var(--ink)" strokeWidth="1.25" />
        <path
          d="M9 6.5V14.5M9 14.5L5.5 11M9 14.5L12.5 11"
          stroke="var(--ink)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
